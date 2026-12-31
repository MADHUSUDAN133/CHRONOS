from __future__ import annotations

import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, TypedDict

from app.engines.archaeology import analyze_repository
from app.engines.decisions import extract_decisions_and_bugs
from app.engines.health import evaluate_decision_health
from app.engines.invariants import discover_invariants
from app.engines.verification import verify_findings


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


AGENT_REGISTRY: List[Dict[str, Any]] = [
    {
        "id": "repository_archaeologist",
        "name": "Repository Archaeologist",
        "role": "Git History & AST Extraction",
        "description": "Ingests commits, diffs, branches, tags, AST symbols, imports, dependencies, docs, and test files while excluding secrets.",
        "inputs": ["Repository URL or local Git path", "Max commit window"],
        "tools": ["GitPython", "Python AST / Regex Symbol Extractor", "Dependency Parser", "GitHub REST API"],
        "outputs": ["Structured repository snapshot", "Commits & diffs", "Function symbol table"],
        "connections": ["decision_intelligence", "bug_historian", "invariant_discovery"],
    },
    {
        "id": "decision_intelligence",
        "name": "Engineering Decision Intelligence",
        "role": "Decision Provenance Reconstruction",
        "description": "Extracts structured engineering decisions with explicit provenance classification (documented, strongly inferred, weakly inferred, unknown).",
        "inputs": ["Commit messages", "ADRs & docs", "Diffs", "GitHub issues"],
        "tools": ["Decision Marker Parser", "Evidence Linker", "LLM Abstraction (optional)"],
        "outputs": ["Structured DecisionRecord[]", "Validity conditions"],
        "connections": ["decision_health", "adversarial_verifier"],
    },
    {
        "id": "bug_historian",
        "name": "Bug Historian",
        "role": "Regression & Bug Lineage",
        "description": "Identifies historical bug-fix commits, links likely introducing commits touching the same files, and attaches test coverage.",
        "inputs": ["Commit history", "Issue references", "Changed file sets"],
        "tools": ["Commit Classifier", "File-History Blame Tracer"],
        "outputs": ["Structured BugRecord[]", "Fix-to-introducer links"],
        "connections": ["invariant_discovery", "decision_health", "future_risk_analyst"],
    },
    {
        "id": "invariant_discovery",
        "name": "Hidden Invariant Discovery",
        "role": "Co-Change & Regression Rules",
        "description": "Discovers statistically co-modified file pairs and regression patterns, explicitly tracking counterexamples so correlations are never misstated as rules.",
        "inputs": ["Commit file sets", "Bug history", "Config/test pairs"],
        "tools": ["Co-Change Matrix Analyzer", "Counterexample Auditor"],
        "outputs": ["Candidate InvariantRecord[]", "Suggested validation tests"],
        "connections": ["adversarial_verifier", "future_risk_analyst"],
    },
    {
        "id": "decision_health",
        "name": "Decision Health",
        "role": "Expiration & Assumption Drift",
        "description": "Evaluates whether past decisions remain valid using transparent factors (integrity, dependencies, assumption drift, test/bug signals) — never age alone.",
        "inputs": ["Decision records", "Dependencies", "Config diffs", "Bug history"],
        "tools": ["Weighted Health Scorer", "Legacy Pin Checker", "Drift Detector"],
        "outputs": ["DecisionHealthRecord[]", "Factor breakdowns"],
        "connections": ["counterfactual_planner"],
    },
    {
        "id": "counterfactual_planner",
        "name": "Counterfactual Experiment Planner",
        "role": "Controlled Intervention Design",
        "description": "Plans safe, isolated counterfactual experiments (revert commit, remove function, config change) with explicit resource limits and human approval gate.",
        "inputs": ["Decision health alerts", "User intervention request", "AST & test map"],
        "tools": ["Isolated Worktree Planner", "Docker Sandbox Gate", "Test Matcher"],
        "outputs": ["Experiment Plan (awaiting approval)"],
        "connections": ["adversarial_verifier"],
    },
    {
        "id": "adversarial_verifier",
        "name": "Adversarial Verification",
        "role": "Claim Challenge & Grounding Audit",
        "description": "Deterministically audits commit SHAs, file existence, symbols, provenance, and counterexamples — downgrading unsupported AI conclusions.",
        "inputs": ["Decisions", "Invariants", "Repository HEAD state"],
        "tools": ["SHA Verifier", "HEAD File & AST Checker", "Evidence Auditor"],
        "outputs": ["VerificationRecord[]", "Adjusted confidence scores"],
        "connections": ["future_risk_analyst"],
    },
    {
        "id": "future_risk_analyst",
        "name": "Future Risk Analysis",
        "role": "Historical Regression Hypotheses",
        "description": "Assesses proposed changes against past bugs, candidate invariants, import fan-in, churn, and test gaps without inventing failure probabilities.",
        "inputs": ["Proposed change/diff", "Bug history", "Invariants", "Import graph"],
        "tools": ["Dependency Fan-In Analyzer", "Weighted Risk Indexer"],
        "outputs": ["Risk hypothesis report", "Recommended regression tests"],
        "connections": [],
    },
]


class ChronosWorkflowState(TypedDict, total=False):
    run_id: str
    repo_id: str
    repo_path: str
    owner: str
    repo_name: str
    source_type: str
    source_url: Optional[str]
    max_commits: int
    archaeology: Dict[str, Any]
    decisions: List[Dict[str, Any]]
    bugs: List[Dict[str, Any]]
    invariants: List[Dict[str, Any]]
    health: List[Dict[str, Any]]
    verifications: List[Dict[str, Any]]
    steps: List[Dict[str, Any]]
    agent_states: Dict[str, Dict[str, Any]]
    errors: List[str]


def _run_with_step(
    state: ChronosWorkflowState,
    agent_id: str,
    tool_name: str,
    fn: Callable[[], Dict[str, Any]],
) -> ChronosWorkflowState:
    started = _utc_now()
    t0 = time.perf_counter()
    steps = list(state.get("steps") or [])
    agent_states = dict(state.get("agent_states") or {})
    steps.append({
        "step_id": uuid.uuid4().hex[:8],
        "agent_name": agent_id,
        "status": "started",
        "message": f"{agent_id} started execution.",
        "tool_name": tool_name,
        "duration_ms": None,
        "evidence_count": 0,
        "timestamp": started,
    })
    try:
        update = fn()
        elapsed = int((time.perf_counter() - t0) * 1000)
        ev_count = int(update.pop("_evidence_count", 0))
        summary = str(update.pop("_summary", "Completed."))
        state.update(update)  # type: ignore[typeddict-item]
        steps.append({
            "step_id": uuid.uuid4().hex[:8],
            "agent_name": agent_id,
            "status": "completed",
            "message": summary,
            "tool_name": tool_name,
            "duration_ms": elapsed,
            "evidence_count": ev_count,
            "timestamp": _utc_now(),
        })
        agent_states[agent_id] = {
            "status": "completed",
            "last_run": _utc_now(),
            "duration_ms": elapsed,
            "summary": summary,
            "evidence_count": ev_count,
        }
    except Exception as exc:
        elapsed = int((time.perf_counter() - t0) * 1000)
        errors = list(state.get("errors") or [])
        errors.append(f"{agent_id}: {exc}")
        state["errors"] = errors
        steps.append({
            "step_id": uuid.uuid4().hex[:8],
            "agent_name": agent_id,
            "status": "error",
            "message": str(exc),
            "tool_name": tool_name,
            "duration_ms": elapsed,
            "evidence_count": 0,
            "timestamp": _utc_now(),
        })
        agent_states[agent_id] = {
            "status": "error",
            "last_run": _utc_now(),
            "duration_ms": elapsed,
            "summary": str(exc),
            "evidence_count": 0,
        }
    state["steps"] = steps
    state["agent_states"] = agent_states
    return state


def run_repository_analysis_workflow(
    repo_id: str,
    repo_path: Path,
    owner: str,
    repo_name: str,
    source_type: str,
    source_url: Optional[str],
    max_commits: int = 120,
) -> Dict[str, Any]:
    """
    Execute the multi-agent CHRONOS analysis pipeline.
    Uses LangGraph StateGraph when `langgraph` is installed; otherwise executes the
    exact same typed state transitions deterministically.
    """
    run_id = f"run_{uuid.uuid4().hex[:10]}"
    started_at = _utc_now()
    initial: ChronosWorkflowState = {
        "run_id": run_id,
        "repo_id": repo_id,
        "repo_path": str(repo_path),
        "owner": owner,
        "repo_name": repo_name,
        "source_type": source_type,
        "source_url": source_url,
        "max_commits": max_commits,
        "steps": [],
        "agent_states": {},
        "errors": [],
    }

    def node_archaeologist(st: ChronosWorkflowState) -> ChronosWorkflowState:
        def work():
            arch = analyze_repository(
                Path(st["repo_path"]),
                max_commits=st["max_commits"],
                owner=st["owner"],
                repo_name=st["repo_name"],
                source_type=st["source_type"],
                source_url=st.get("source_url"),
            )
            return {
                "archaeology": arch,
                "_evidence_count": arch["total_commits"],
                "_summary": f"Extracted {arch['total_commits']} commits, {arch['total_files']} files, {arch['total_functions']} symbols.",
            }
        return _run_with_step(st, "repository_archaeologist", "GitPython + AST Extractor", work)

    def node_decisions_and_bugs(st: ChronosWorkflowState) -> ChronosWorkflowState:
        def work_dec():
            decs, bugs = extract_decisions_and_bugs(st["repo_id"], st.get("archaeology", {}))
            return {
                "decisions": decs,
                "bugs": bugs,
                "_evidence_count": len(decs),
                "_summary": f"Extracted {len(decs)} engineering decision record(s) with explicit provenance.",
            }
        st = _run_with_step(st, "decision_intelligence", "Decision Provenance Parser", work_dec)

        def work_bug():
            bugs = st.get("bugs", [])
            return {
                "_evidence_count": len(bugs),
                "_summary": f"Cataloged {len(bugs)} historical bug-fix record(s) with file & commit links.",
            }
        return _run_with_step(st, "bug_historian", "Bug Lineage Tracer", work_bug)

    def node_invariants(st: ChronosWorkflowState) -> ChronosWorkflowState:
        def work():
            invs = discover_invariants(st["repo_id"], st.get("archaeology", {}), st.get("bugs", []))
            return {
                "invariants": invs,
                "_evidence_count": len(invs),
                "_summary": f"Identified {len(invs)} candidate co-change invariant(s) with counterexample audit.",
            }
        return _run_with_step(st, "invariant_discovery", "Co-Change Matrix Analyzer", work)

    def node_health(st: ChronosWorkflowState) -> ChronosWorkflowState:
        def work():
            hlth = evaluate_decision_health(
                st["repo_id"],
                st.get("decisions", []),
                st.get("archaeology", {}),
                st.get("bugs", []),
            )
            return {
                "health": hlth,
                "_evidence_count": len(hlth),
                "_summary": f"Evaluated health scores for {len(hlth)} engineering decision(s) (no age penalty).",
            }
        return _run_with_step(st, "decision_health", "Multi-Factor Health Scorer", work)

    def node_verify(st: ChronosWorkflowState) -> ChronosWorkflowState:
        def work():
            vers = verify_findings(
                st["repo_id"],
                st.get("archaeology", {}),
                st.get("decisions", []),
                st.get("bugs", []),
                st.get("invariants", []),
            )
            downgraded = sum(1 for v in vers if v["adjusted_confidence"] < v["initial_confidence"])
            return {
                "verifications": vers,
                "_evidence_count": len(vers),
                "_summary": f"Audited {len(vers)} claim(s); downgraded confidence on {downgraded} unsupported/inferred item(s).",
            }
        return _run_with_step(st, "adversarial_verifier", "SHA & HEAD Evidence Auditor", work)

    orchestrator_mode = "deterministic_state_graph"
    try:
        from langgraph.graph import StateGraph, END  # type: ignore

        graph = StateGraph(ChronosWorkflowState)
        graph.add_node("archaeologist", node_archaeologist)
        graph.add_node("decisions_bugs", node_decisions_and_bugs)
        graph.add_node("invariants", node_invariants)
        graph.add_node("health", node_health)
        graph.add_node("verifier", node_verify)
        graph.set_entry_point("archaeologist")
        graph.add_edge("archaeologist", "decisions_bugs")
        graph.add_edge("decisions_bugs", "invariants")
        graph.add_edge("invariants", "health")
        graph.add_edge("health", "verifier")
        graph.add_edge("verifier", END)
        app = graph.compile()
        final_state = app.invoke(initial)
        orchestrator_mode = "langgraph"
    except Exception:
        st = node_archaeologist(initial)
        st = node_decisions_and_bugs(st)
        st = node_invariants(st)
        st = node_health(st)
        final_state = node_verify(st)

    # Mark standby agents honestly
    agent_states = dict(final_state.get("agent_states") or {})
    for standby_id in ("counterfactual_planner", "future_risk_analyst"):
        agent_states.setdefault(standby_id, {
            "status": "idle",
            "last_run": None,
            "duration_ms": 0,
            "summary": "Ready for on-demand invocation.",
            "evidence_count": 0,
        })
    final_state["agent_states"] = agent_states

    return {
        "run_id": run_id,
        "orchestrator_mode": orchestrator_mode,
        "started_at": started_at,
        "completed_at": _utc_now(),
        "state": final_state,
    }
