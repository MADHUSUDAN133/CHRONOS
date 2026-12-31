from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional

from sqlalchemy.orm import Session

from app.agents.orchestrator import run_repository_analysis_workflow
from app.models.db import (
    AgentExecutionORM,
    AgentRunORM,
    BugORM,
    CommitORM,
    DecisionHealthORM,
    DecisionORM,
    EvidenceRecordORM,
    FunctionSymbolORM,
    InvariantORM,
    RepositoryAnalysisJobORM,
    RepositoryORM,
    VerificationORM,
)
from app.services.graph import graph_service
from app.services.vector_store import vector_store
from app.utils.audit import write_audit_log


def populate_graph_and_vector_store(
    repo_id: str,
    arch: Dict[str, Any],
    decisions: list[Dict[str, Any]],
    bugs: list[Dict[str, Any]],
    invariants: list[Dict[str, Any]],
) -> None:
    graph_service.clear_repo(repo_id)
    vector_store.clear_repo(repo_id)

    repo_node_id = f"repo:{repo_id}"
    graph_service.upsert_node(
        repo_node_id,
        "Repository",
        arch["name"],
        repo_id,
        properties={
            "owner": arch.get("owner"),
            "branch": arch.get("default_branch"),
            "total_commits": arch.get("total_commits"),
            "languages": arch.get("languages"),
        },
        timestamp=arch.get("commits", [{}])[0].get("committed_at") if arch.get("commits") else None,
        verification_status="verified",
    )

    # Files & Tests
    for f in arch.get("file_tree", [])[:80]:
        fp = f["path"]
        nid = f"file:{repo_id}:{fp}"
        ntype = "Test" if f.get("is_test") else "File"
        graph_service.upsert_node(
            nid,
            ntype,
            fp.split("/")[-1],
            repo_id,
            properties={"path": fp, "language": f.get("language"), "size": f.get("size")},
            verification_status="verified",
        )
        graph_service.upsert_edge(
            repo_node_id,
            nid,
            "RELATED_TO",
            repo_id,
            source_evidence=f"Working tree file {fp}",
            confidence=1.0,
            verification_status="verified",
            epistemic_type="observed",
        )

    # Dependencies
    for dep in arch.get("dependencies", [])[:30]:
        dnid = f"dep:{repo_id}:{dep['name']}"
        graph_service.upsert_node(
            dnid,
            "Dependency",
            f"{dep['name']} {dep.get('version', '')}".strip(),
            repo_id,
            properties=dep,
            verification_status="verified",
        )
        src_file = f"file:{repo_id}:{dep.get('source_file', '')}"
        if dep.get("source_file"):
            graph_service.upsert_edge(
                repo_node_id,
                dnid,
                "DEPENDS_ON",
                repo_id,
                source_evidence=dep.get("source_file", ""),
                confidence=0.98,
                verification_status="verified",
                epistemic_type="observed",
            )
            if src_file in graph_service._nodes:
                graph_service.upsert_edge(
                    src_file,
                    dnid,
                    "DEPENDS_ON",
                    repo_id,
                    source_evidence=dep.get("source_file", ""),
                    confidence=0.98,
                    verification_status="verified",
                    epistemic_type="observed",
                )

    # Import edges
    for imp in arch.get("imports", [])[:60]:
        src = f"file:{repo_id}:{imp['source_file']}"
        mod = imp["target_module"].split(".")[0]
        target_candidates = [
            f"file:{repo_id}:{f['path']}"
            for f in arch.get("file_tree", [])
            if f["path"].endswith(f"{mod}.py") or f["path"].endswith(f"{mod}.ts")
        ]
        if target_candidates and src in graph_service._nodes:
            graph_service.upsert_edge(
                src,
                target_candidates[0],
                "DEPENDS_ON",
                repo_id,
                source_evidence=f"import {imp['target_module']}",
                confidence=0.95,
                verification_status="verified",
                epistemic_type="observed",
            )

    # Commits
    for c in arch.get("commits", [])[:50]:
        cid = f"commit:{repo_id}:{c['short_sha']}"
        graph_service.upsert_node(
            cid,
            "Commit",
            f"{c['short_sha']} · {c['summary'][:36]}",
            repo_id,
            properties={
                "sha": c["sha"],
                "short_sha": c["short_sha"],
                "author": c["author_name"],
                "summary": c["summary"],
                "classification": c["classification"],
                "insertions": c["insertions"],
                "deletions": c["deletions"],
            },
            timestamp=c["committed_at"],
            verification_status="verified",
        )
        for fp in c.get("changed_file_paths", [])[:8]:
            fnid = f"file:{repo_id}:{fp}"
            if fnid in graph_service._nodes:
                graph_service.upsert_edge(
                    fnid,
                    cid,
                    "MODIFIED_BY",
                    repo_id,
                    source_evidence=f"Commit {c['short_sha']} stats",
                    timestamp=c["committed_at"],
                    confidence=1.0,
                    verification_status="verified",
                    epistemic_type="observed",
                )
        vector_store.upsert(
            f"commit:{repo_id}:{c['short_sha']}",
            repo_id,
            "commit",
            f"{c['short_sha']}: {c['summary']}",
            c["message"],
            {"commit": c["short_sha"], "files": c.get("changed_file_paths", []), "timestamp": c["committed_at"]},
        )

    # Functions
    for s in arch.get("symbols", [])[:60]:
        fnid = f"func:{repo_id}:{s['file_path']}::{s['name']}"
        graph_service.upsert_node(
            fnid,
            "Class" if s.get("kind") == "class" else "Function",
            s["name"],
            repo_id,
            properties=s,
            verification_status="verified",
        )
        parent_file = f"file:{repo_id}:{s['file_path']}"
        if parent_file in graph_service._nodes:
            graph_service.upsert_edge(
                parent_file,
                fnid,
                "IMPLEMENTS",
                repo_id,
                source_evidence=f"{s['file_path']}:{s['start_line']}",
                confidence=1.0,
                verification_status="verified",
                epistemic_type="observed",
            )
        if s.get("introduced_commit"):
            cid = f"commit:{repo_id}:{s['introduced_commit'][:8]}"
            if cid in graph_service._nodes:
                graph_service.upsert_edge(
                    fnid,
                    cid,
                    "INTRODUCED_BY",
                    repo_id,
                    source_evidence=f"AST + git diff trace ({s['introduced_commit'][:8]})",
                    confidence=0.82,
                    verification_status="historically_supported",
                    epistemic_type="observed",
                )

    # Decisions
    for d in decisions:
        dnid = f"dec:{d['id']}"
        graph_service.upsert_node(
            dnid,
            "Decision",
            f"{d.get('decision_code', '')} {d['decision'][:36]}".strip(),
            repo_id,
            properties={
                "decision_id": d["id"],
                "decision": d["decision"],
                "reason": d["reason"],
                "provenance": d["provenance"],
                "confidence": d["confidence"],
                "commit": (d.get("related_commit") or "")[:8],
            },
            timestamp=d.get("created_at"),
            verification_status=d.get("verification_status", "unverified"),
        )
        if d.get("related_commit"):
            cid = f"commit:{repo_id}:{d['related_commit'][:8]}"
            if cid in graph_service._nodes:
                graph_service.upsert_edge(
                    dnid,
                    cid,
                    "INTRODUCED_BY",
                    repo_id,
                    source_evidence=f"Commit {d['related_commit'][:8]}",
                    timestamp=d.get("created_at"),
                    confidence=d["confidence"],
                    verification_status=d["verification_status"],
                    epistemic_type="observed" if d["provenance"] == "explicitly_documented" else "inferred_causal",
                )
        for fp in d.get("related_files", [])[:5]:
            fnid = f"file:{repo_id}:{fp}"
            if fnid in graph_service._nodes:
                graph_service.upsert_edge(
                    dnid,
                    fnid,
                    "RELATED_TO",
                    repo_id,
                    source_evidence=f"Decision evidence: {fp}",
                    timestamp=d.get("created_at"),
                    confidence=d["confidence"],
                    verification_status=d["verification_status"],
                    epistemic_type="observed",
                )
        vector_store.upsert(
            f"dec:{d['id']}",
            repo_id,
            "decision",
            d["decision"],
            f"{d['reason']} {' '.join(d.get('related_files', []))} {' '.join(d.get('related_functions', []))}",
            {
                "id": d["id"],
                "provenance": d["provenance"],
                "confidence": d["confidence"],
                "verification_status": d["verification_status"],
                "commit": (d.get("related_commit") or "")[:8],
                "files": d.get("related_files", []),
            },
        )

    # Bugs
    for b in bugs:
        bnid = f"bug:{b['id']}"
        graph_service.upsert_node(
            bnid,
            "Bug",
            b["title"][:40],
            repo_id,
            properties={
                "bug_id": b["id"],
                "title": b["title"],
                "summary": b["summary"],
                "fix_commit": (b.get("fix_commit") or "")[:8],
                "confidence": b["confidence"],
            },
            timestamp=b.get("timestamp"),
            verification_status=b.get("verification_status", "historically_supported"),
        )
        if b.get("fix_commit"):
            cid = f"commit:{repo_id}:{b['fix_commit'][:8]}"
            if cid in graph_service._nodes:
                graph_service.upsert_edge(
                    cid,
                    bnid,
                    "FIXES",
                    repo_id,
                    source_evidence=f"Bugfix commit {b['fix_commit'][:8]}",
                    timestamp=b.get("timestamp"),
                    confidence=b["confidence"],
                    verification_status=b["verification_status"],
                    epistemic_type="observed",
                )
        for fp in b.get("affected_files", [])[:4]:
            fnid = f"file:{repo_id}:{fp}"
            if fnid in graph_service._nodes:
                graph_service.upsert_edge(
                    bnid,
                    fnid,
                    "OBSERVED_IN",
                    repo_id,
                    source_evidence=f"Affected file {fp}",
                    timestamp=b.get("timestamp"),
                    confidence=b["confidence"],
                    verification_status="historically_supported",
                    epistemic_type="observed",
                )
        for tf in b.get("related_tests", [])[:2]:
            tnid = f"file:{repo_id}:{tf}"
            if tnid in graph_service._nodes:
                graph_service.upsert_edge(
                    bnid,
                    tnid,
                    "TESTED_BY",
                    repo_id,
                    source_evidence=f"Matched test {tf}",
                    confidence=0.75,
                    verification_status="partially_supported",
                    epistemic_type="inferred_causal",
                )
        vector_store.upsert(
            f"bug:{b['id']}",
            repo_id,
            "bug",
            b["title"],
            f"{b['summary']} {' '.join(b.get('affected_files', []))}",
            {
                "id": b["id"],
                "fix_commit": (b.get("fix_commit") or "")[:8],
                "confidence": b["confidence"],
                "verification_status": b["verification_status"],
                "files": b.get("affected_files", []),
            },
        )

    # Invariants
    for inv in invariants:
        inid = f"inv:{inv['id']}"
        graph_service.upsert_node(
            inid,
            "Invariant",
            inv["proposed_rule"][:42],
            repo_id,
            properties={
                "invariant_id": inv["id"],
                "proposed_rule": inv["proposed_rule"],
                "pattern_type": inv["pattern_type"],
                "support_count": inv.get("support_count", 0),
                "confidence": inv["confidence"],
            },
            verification_status=inv.get("verification_status", "partially_supported"),
        )
        for fp in inv.get("supporting_files", [])[:4]:
            fnid = f"file:{repo_id}:{fp}"
            if fnid in graph_service._nodes:
                graph_service.upsert_edge(
                    inid,
                    fnid,
                    "REQUIRES",
                    repo_id,
                    source_evidence=f"Co-changed in {inv.get('support_count', 0)} commits",
                    confidence=inv["confidence"],
                    verification_status=inv["verification_status"],
                    epistemic_type="inferred_causal",
                )
        vector_store.upsert(
            f"inv:{inv['id']}",
            repo_id,
            "invariant",
            inv["proposed_rule"],
            inv["rationale"],
            {
                "id": inv["id"],
                "confidence": inv["confidence"],
                "verification_status": inv["verification_status"],
                "files": inv.get("supporting_files", []),
            },
        )

    graph_service.commit()
    vector_store.commit()


def execute_and_persist_repo_analysis(
    db: Session,
    repo_orm: RepositoryORM,
    max_commits: int = 120,
    job_id: Optional[str] = None,
    actor: str = "developer",
) -> Dict[str, Any]:
    job_id = job_id or f"job_{uuid.uuid4().hex[:10]}"
    now_dt = datetime.now(timezone.utc)
    job = db.query(RepositoryAnalysisJobORM).filter(RepositoryAnalysisJobORM.id == job_id).first()
    if not job:
        job = RepositoryAnalysisJobORM(
            id=job_id,
            repo_id=repo_orm.id,
            status="running",
            progress_pct=10,
            started_at=now_dt,
        )
        db.add(job)
    else:
        job.status = "running"
        job.progress_pct = 10
        job.started_at = now_dt

    repo_orm.analysis_status = "running"
    repo_orm.analysis_error = None
    db.commit()

    try:
        wf = run_repository_analysis_workflow(
            repo_id=repo_orm.id,
            repo_path=Path(repo_orm.local_path),
            owner=repo_orm.owner,
            repo_name=repo_orm.name,
            source_type=repo_orm.source_type,
            source_url=repo_orm.source_url,
            max_commits=max_commits,
        )
        st = wf["state"]
        arch = st.get("archaeology", {})
        decisions = st.get("decisions", [])
        bugs = st.get("bugs", [])
        invariants = st.get("invariants", [])
        health = st.get("health", [])
        verifications = st.get("verifications", [])

        # Clear old derived rows for this repo before re-inserting
        for model in (CommitORM, FunctionSymbolORM, DecisionORM, BugORM, InvariantORM, DecisionHealthORM, VerificationORM, EvidenceRecordORM):
            db.query(model).filter(model.repo_id == repo_orm.id).delete()

        # Update repository metadata
        repo_orm.default_branch = arch.get("default_branch", repo_orm.default_branch)
        repo_orm.latest_commit = arch.get("latest_commit")
        repo_orm.languages = arch.get("languages", {})
        repo_orm.branches = arch.get("branches", [])
        repo_orm.tags = arch.get("tags", [])
        repo_orm.dependencies = arch.get("dependencies", [])
        repo_orm.test_files = arch.get("test_files", [])
        repo_orm.doc_files = arch.get("doc_files", [])
        repo_orm.file_tree = arch.get("file_tree", [])
        repo_orm.imports = arch.get("imports", [])
        repo_orm.readme_summary = arch.get("readme_summary", "")
        repo_orm.total_commits = arch.get("total_commits", 0)
        repo_orm.total_files = arch.get("total_files", 0)
        repo_orm.total_functions = arch.get("total_functions", 0)
        repo_orm.analysis_status = "completed"
        repo_orm.last_analyzed_at = datetime.now(timezone.utc)

        for c in arch.get("commits", []):
            db.add(CommitORM(
                id=f"{repo_orm.id}:{c['sha']}",
                repo_id=repo_orm.id,
                sha=c["sha"],
                short_sha=c["short_sha"],
                author_name=c["author_name"],
                author_email=c["author_email"],
                message=c["message"],
                summary=c["summary"],
                committed_at=c["committed_at"],
                parents=c.get("parents", []),
                changed_files=c.get("changed_files", []),
                insertions=c.get("insertions", 0),
                deletions=c.get("deletions", 0),
                diff_preview=c.get("diff_preview", ""),
                tags=c.get("tags", []),
                classification=c.get("classification", "chore"),
            ))

        for s in arch.get("symbols", []):
            sym_id = f"{repo_orm.id}:{s['file_path']}:{s['name']}:{s['start_line']}"
            db.add(FunctionSymbolORM(
                id=sym_id[:190],
                repo_id=repo_orm.id,
                file_path=s["file_path"],
                name=s["name"],
                kind=s.get("kind", "function"),
                start_line=s.get("start_line", 1),
                end_line=s.get("end_line", 1),
                signature=s.get("signature", ""),
                docstring=s.get("docstring", ""),
                language=s.get("language", "Python"),
                introduced_commit=s.get("introduced_commit"),
                last_modified_commit=s.get("last_modified_commit"),
                change_count=s.get("change_count", 1),
            ))

        evidence_count = 0
        for d in decisions:
            db.add(DecisionORM(**d))
            for ev in d.get("source_evidence", []):
                db.add(EvidenceRecordORM(
                    id=f"evr_{uuid.uuid4().hex[:12]}",
                    repo_id=repo_orm.id,
                    entity_type="decision",
                    entity_id=d["id"],
                    source_type=ev.get("source_type", "commit"),
                    source_ref=ev.get("source_ref", ""),
                    excerpt=ev.get("excerpt", ""),
                    reference_verified=(d.get("verification_status") in ("verified", "historically_supported")),
                    confidence=float(d.get("confidence", 0.5)),
                    observed_at=ev.get("timestamp"),
                ))
                evidence_count += 1

        for b in bugs:
            db.add(BugORM(**b))
            for ev in b.get("evidence", []):
                db.add(EvidenceRecordORM(
                    id=f"evr_{uuid.uuid4().hex[:12]}",
                    repo_id=repo_orm.id,
                    entity_type="bug",
                    entity_id=b["id"],
                    source_type=ev.get("source_type", "commit"),
                    source_ref=ev.get("source_ref", ""),
                    excerpt=ev.get("excerpt", ""),
                    reference_verified=True,
                    confidence=float(b.get("confidence", 0.7)),
                    observed_at=ev.get("timestamp"),
                ))
                evidence_count += 1

        for inv in invariants:
            db.add(InvariantORM(**inv))
        for h in health:
            db.add(DecisionHealthORM(**h))
        for v in verifications:
            db.add(VerificationORM(**v))

        db.add(AgentRunORM(
            id=wf["run_id"],
            repo_id=repo_orm.id,
            job_id=job_id,
            workflow_type="full_repository_analysis",
            status="completed",
            active_agent=None,
            orchestrator_mode=wf["orchestrator_mode"],
            steps=st.get("steps", []),
            agent_states=st.get("agent_states", {}),
            started_at=wf["started_at"],
            completed_at=wf["completed_at"],
        ))
        db.flush()

        # Persist per-agent execution rows
        for ag_name, ag_state in (st.get("agent_states") or {}).items():
            db.add(AgentExecutionORM(
                id=f"aex_{uuid.uuid4().hex[:12]}",
                run_id=wf["run_id"],
                repo_id=repo_orm.id,
                agent_name=ag_name,
                status=ag_state.get("status", "idle"),
                duration_ms=int(ag_state.get("duration_ms") or 0),
                evidence_count=int(ag_state.get("evidence_count") or 0),
                summary=str(ag_state.get("summary") or ""),
            ))

        summary = {
            "repo_id": repo_orm.id,
            "job_id": job_id,
            "run_id": wf["run_id"],
            "orchestrator_mode": wf["orchestrator_mode"],
            "total_commits": arch.get("total_commits", 0),
            "decisions_count": len(decisions),
            "bugs_count": len(bugs),
            "invariants_count": len(invariants),
            "verifications_count": len(verifications),
            "evidence_records_count": evidence_count,
        }
        job.status = "completed"
        job.progress_pct = 100
        job.orchestrator_mode = wf["orchestrator_mode"]
        job.summary = summary
        job.completed_at = datetime.now(timezone.utc)

        write_audit_log(
            db,
            action="repository.analyzed",
            resource_type="repository",
            resource_id=repo_orm.id,
            repo_id=repo_orm.id,
            actor=actor,
            details=summary,
        )

        db.commit()
        populate_graph_and_vector_store(repo_orm.id, arch, decisions, bugs, invariants)
        return summary
    except Exception as exc:
        repo_orm.analysis_status = "error"
        repo_orm.analysis_error = str(exc)
        job.status = "failed"
        job.error_message = str(exc)
        job.completed_at = datetime.now(timezone.utc)
        write_audit_log(
            db,
            action="repository.analysis_failed",
            resource_type="repository",
            resource_id=repo_orm.id,
            repo_id=repo_orm.id,
            actor=actor,
            outcome="failure",
            details={"error": str(exc)},
        )
        db.commit()
        raise
