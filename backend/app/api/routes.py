from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse, PlainTextResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.agents.orchestrator import AGENT_REGISTRY
from app.config import settings
from app.engines.archaeology import clone_github_repository
from app.engines.counterfactual import build_experiment_plan, execute_experiment
from app.engines.reports import generate_markdown_and_pdf
from app.engines.risk import analyze_change_risk
from app.models.db import (
    AgentExecutionORM,
    AgentRunORM,
    AuditLogORM,
    BugORM,
    CommitORM,
    DecisionHealthORM,
    DecisionORM,
    EvidenceRecordORM,
    ExperimentORM,
    ExperimentResultORM,
    ExperimentRunORM,
    FunctionSymbolORM,
    InvariantORM,
    ReportORM,
    RepositoryAnalysisJobORM,
    RepositoryORM,
    RiskAssessmentORM,
    VerificationORM,
    get_db,
)
from app.utils.audit import write_audit_log
from app.models.schemas import (
    ExperimentApproveRequest,
    ExperimentPlanRequest,
    GraphQueryRequest,
    MemoryQueryRequest,
    ReportGenerateRequest,
    RepositoryCreateRequest,
    RiskAnalyzeRequest,
    SettingsUpdateRequest,
)
from app.services.graph import EDGE_TYPES, NODE_TYPES, graph_service
from app.services.llm import llm_service
from app.services.pipeline import execute_and_persist_repo_analysis
from app.services.sample_repo import ensure_sample_repository
from app.services.vector_store import vector_store
from app.utils.security import is_docker_available, safe_local_git_path

router = APIRouter()


def _repo_dict(r: RepositoryORM) -> Dict[str, Any]:
    return {
        "id": r.id,
        "name": r.name,
        "owner": r.owner,
        "source_type": r.source_type,
        "source_url": r.source_url,
        "default_branch": r.default_branch,
        "latest_commit": r.latest_commit,
        "languages": r.languages or {},
        "branches": r.branches or [],
        "tags": r.tags or [],
        "dependencies": r.dependencies or [],
        "test_files": r.test_files or [],
        "doc_files": r.doc_files or [],
        "file_tree": r.file_tree or [],
        "imports": r.imports or [],
        "readme_summary": r.readme_summary or "",
        "total_commits": r.total_commits or 0,
        "total_files": r.total_files or 0,
        "total_functions": r.total_functions or 0,
        "analysis_status": r.analysis_status,
        "analysis_error": r.analysis_error,
        "is_sample": bool(r.is_sample),
        "last_analyzed_at": r.last_analyzed_at.isoformat() if r.last_analyzed_at else None,
        "created_at": r.created_at.isoformat() if r.created_at else None,
    }


def _commit_dict(c: CommitORM) -> Dict[str, Any]:
    return {
        "id": c.id,
        "repo_id": c.repo_id,
        "sha": c.sha,
        "short_sha": c.short_sha,
        "author_name": c.author_name,
        "author_email": c.author_email,
        "message": c.message,
        "summary": c.summary,
        "committed_at": c.committed_at,
        "parents": c.parents or [],
        "changed_files": c.changed_files or [],
        "insertions": c.insertions or 0,
        "deletions": c.deletions or 0,
        "diff_preview": c.diff_preview or "",
        "tags": c.tags or [],
        "classification": c.classification,
    }


def _dec_dict(d: DecisionORM) -> Dict[str, Any]:
    return {
        "id": d.id,
        "decision_code": d.decision_code,
        "repo_id": d.repo_id,
        "decision": d.decision,
        "reason": d.reason,
        "provenance": d.provenance,
        "related_files": d.related_files or [],
        "related_functions": d.related_functions or [],
        "related_commit": d.related_commit,
        "source_evidence": d.source_evidence or [],
        "validity_conditions": d.validity_conditions or [],
        "confidence": d.confidence,
        "verification_status": d.verification_status,
        "created_at": d.created_at,
    }


def _bug_dict(b: BugORM) -> Dict[str, Any]:
    return {
        "id": b.id,
        "repo_id": b.repo_id,
        "title": b.title,
        "summary": b.summary,
        "fix_commit": b.fix_commit,
        "introduced_by_commit": b.introduced_by_commit,
        "affected_files": b.affected_files or [],
        "affected_functions": b.affected_functions or [],
        "related_tests": b.related_tests or [],
        "evidence": b.evidence or [],
        "timestamp": b.timestamp,
        "confidence": b.confidence,
        "verification_status": b.verification_status,
    }


def _inv_dict(i: InvariantORM) -> Dict[str, Any]:
    return {
        "id": i.id,
        "repo_id": i.repo_id,
        "proposed_rule": i.proposed_rule,
        "rationale": i.rationale,
        "pattern_type": i.pattern_type,
        "supporting_files": i.supporting_files or [],
        "supporting_functions": i.supporting_functions or [],
        "supporting_commits": i.supporting_commits or [],
        "historical_examples": i.historical_examples or [],
        "counterexamples": i.counterexamples or [],
        "support_count": i.support_count,
        "co_change_ratio": i.co_change_ratio,
        "confidence": i.confidence,
        "verification_status": i.verification_status,
        "review_state": i.review_state,
        "suggested_test": i.suggested_test,
    }


def _health_dict(h: DecisionHealthORM) -> Dict[str, Any]:
    return {
        "id": h.id,
        "repo_id": h.repo_id,
        "decision_id": h.decision_id,
        "decision_title": h.decision_title,
        "original_date": h.original_date,
        "health_score": h.health_score,
        "status": h.status,
        "factors": h.factors or [],
        "detected_changes": h.detected_changes or [],
        "validity_conditions": h.validity_conditions or [],
        "formula_explanation": h.formula_explanation,
        "recommended_action": h.recommended_action,
        "evaluated_at": h.evaluated_at,
    }


def _ver_dict(v: VerificationORM) -> Dict[str, Any]:
    return {
        "id": v.id,
        "repo_id": v.repo_id,
        "target_type": v.target_type,
        "target_id": v.target_id,
        "original_claim": v.original_claim,
        "claim_type": v.claim_type,
        "initial_confidence": v.initial_confidence,
        "adjusted_confidence": v.adjusted_confidence,
        "status": v.status,
        "checks": v.checks or [],
        "supporting_evidence": v.supporting_evidence or [],
        "contradictory_evidence": v.contradictory_evidence or [],
        "missing_evidence": v.missing_evidence or [],
        "verifier_notes": v.verifier_notes,
        "verified_at": v.verified_at,
    }


def _exp_dict(e: ExperimentORM) -> Dict[str, Any]:
    return {
        "id": e.id,
        "repo_id": e.repo_id,
        "title": e.title,
        "question": e.question,
        "branch": e.branch,
        "target_commit": e.target_commit,
        "target_file": e.target_file,
        "target_function": e.target_function,
        "experiment_type": e.experiment_type,
        "description": e.description,
        "status": e.status,
        "requires_approval": bool(e.requires_approval),
        "approved_by": e.approved_by,
        "approved_at": e.approved_at,
        "plan": e.plan or {},
        "timeline": e.timeline or [],
        "original_code": e.original_code or "",
        "counterfactual_code": e.counterfactual_code or "",
        "unified_diff": e.unified_diff or "",
        "baseline_results": e.baseline_results or {},
        "modified_results": e.modified_results or {},
        "comparison": e.comparison or {},
        "logs": e.logs or "",
        "limitations": e.limitations or [],
        "verification_status": e.verification_status,
        "report": e.report or {},
        "execution_mode": e.execution_mode,
        "created_at": e.created_at,
        "completed_at": e.completed_at,
    }


def _risk_dict(r: RiskAssessmentORM) -> Dict[str, Any]:
    return {
        "id": r.id,
        "repo_id": r.repo_id,
        "description": r.description,
        "branch": r.branch,
        "target_commit": r.target_commit,
        "target_files": r.target_files or [],
        "overall_level": r.overall_level,
        "score": r.score,
        "score_formula": r.score_formula,
        "factors": r.factors or [],
        "affected_components": r.affected_components or [],
        "historical_bugs": r.historical_bugs or [],
        "related_invariants": r.related_invariants or [],
        "recommended_tests": r.recommended_tests or [],
        "evidence": r.evidence or [],
        "uncertainties": r.uncertainties or [],
        "confidence": r.confidence,
        "created_at": r.created_at,
    }


# ---------------------------------------------------------------------------
# Health & Overview
# ---------------------------------------------------------------------------
@router.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
        "docker_sandbox_available": is_docker_available(),
        "graph_backend": graph_service.backend_mode,
        "vector_backend": vector_store.backend_mode,
        "llm_provider": llm_service.active_provider,
    }


@router.get("/health/live")
def health_live():
    return {"status": "alive", "version": settings.app_version}


@router.get("/health/ready")
def health_ready(db: Session = Depends(get_db)):
    db_ok = True
    db_err = None
    try:
        db.execute(text("SELECT 1"))
    except Exception as exc:
        db_ok = False
        db_err = str(exc)
    return {
        "status": "ready" if db_ok else "degraded",
        "checks": {
            "database": {
                "ok": db_ok,
                "dialect": "postgresql" if settings.database_url.startswith("postgres") else "sqlite",
                "error": db_err,
            },
            "graph": graph_service.status(),
            "vector": vector_store.status(),
            "docker_sandbox": is_docker_available(),
        },
    }


@router.get("/overview")
def get_overview(repo_id: Optional[str] = None, db: Session = Depends(get_db)):
    repos = db.query(RepositoryORM).order_by(RepositoryORM.created_at.desc()).all()
    repo_ids = [repo_id] if repo_id else [r.id for r in repos]
    repo_name_map = {r.id: r.name for r in repos}

    q_commits = db.query(CommitORM).filter(CommitORM.repo_id.in_(repo_ids)) if repo_ids else None
    commits = q_commits.order_by(CommitORM.committed_at.asc()).all() if q_commits else []
    decisions = db.query(DecisionORM).filter(DecisionORM.repo_id.in_(repo_ids)).all() if repo_ids else []
    bugs = db.query(BugORM).filter(BugORM.repo_id.in_(repo_ids)).all() if repo_ids else []
    invariants = db.query(InvariantORM).filter(InvariantORM.repo_id.in_(repo_ids)).all() if repo_ids else []
    health = db.query(DecisionHealthORM).filter(DecisionHealthORM.repo_id.in_(repo_ids)).all() if repo_ids else []
    verifications = db.query(VerificationORM).filter(VerificationORM.repo_id.in_(repo_ids)).all() if repo_ids else []
    experiments = db.query(ExperimentORM).filter(ExperimentORM.repo_id.in_(repo_ids)).order_by(ExperimentORM.created_at.desc()).all() if repo_ids else []
    latest_run = db.query(AgentRunORM).order_by(AgentRunORM.started_at.desc()).first()

    # Build real timeline from commit timestamps grouped by date
    bucket: Dict[str, Dict[str, Any]] = {}
    for c in commits:
        day = (c.committed_at or "")[:10] or "unknown"
        entry = bucket.setdefault(day, {"date": day, "commits": 0, "bugfixes": 0, "decisions": 0, "insertions": 0})
        entry["commits"] += 1
        entry["insertions"] += min(c.insertions or 0, 500)
        if c.classification == "bugfix":
            entry["bugfixes"] += 1
        if c.classification == "decision":
            entry["decisions"] += 1
    activity_timeline = sorted(bucket.values(), key=lambda x: x["date"])[-24:]

    health_dist = {
        "healthy": sum(1 for h in health if h.status == "healthy"),
        "review_recommended": sum(1 for h in health if h.status == "review_recommended"),
        "potentially_outdated": sum(1 for h in health if h.status == "potentially_outdated"),
        "insufficient_evidence": sum(1 for h in health if h.status == "insufficient_evidence"),
    }

    verified_count = sum(1 for v in verifications if v.status in ("verified", "historically_supported"))
    findings: List[Dict[str, Any]] = []
    for d in decisions[:8]:
        findings.append({
            "id": d.id,
            "type": "decision",
            "title": d.decision,
            "repository": repo_name_map.get(d.repo_id, d.repo_id),
            "repo_id": d.repo_id,
            "evidence_count": len(d.source_evidence or []),
            "confidence": d.confidence,
            "verification_status": d.verification_status,
            "timestamp": d.created_at,
        })
    for b in bugs[:4]:
        findings.append({
            "id": b.id,
            "type": "bug",
            "title": b.title,
            "repository": repo_name_map.get(b.repo_id, b.repo_id),
            "repo_id": b.repo_id,
            "evidence_count": len(b.evidence or []),
            "confidence": b.confidence,
            "verification_status": b.verification_status,
            "timestamp": b.timestamp,
        })
    findings.sort(key=lambda x: x.get("timestamp") or "", reverse=True)

    return {
        "metrics": {
            "connected_repositories": len(repos),
            "commits_analyzed": len(commits),
            "engineering_decisions": len(decisions),
            "historical_bugs": len(bugs),
            "experiments_executed": len(experiments),
            "outdated_decisions": health_dist["potentially_outdated"],
            "hidden_invariants": len(invariants),
            "verified_findings": verified_count,
            "total_verifications": len(verifications),
        },
        "activity_timeline": activity_timeline,
        "knowledge_distribution": [
            {"name": "Decisions", "count": len(decisions)},
            {"name": "Bugs", "count": len(bugs)},
            {"name": "Invariants", "count": len(invariants)},
            {"name": "Commits", "count": len(commits)},
            {"name": "Experiments", "count": len(experiments)},
        ],
        "decision_health_distribution": health_dist,
        "recent_experiments": [_exp_dict(e) for e in experiments[:5]],
        "recent_findings": findings[:10],
        "agent_activity": (latest_run.agent_states if latest_run else {}),
        "repositories": [_repo_dict(r) for r in repos],
    }


# ---------------------------------------------------------------------------
# Repositories (Module 1)
# ---------------------------------------------------------------------------
@router.get("/repositories")
def list_repositories(db: Session = Depends(get_db)):
    repos = db.query(RepositoryORM).order_by(RepositoryORM.created_at.desc()).all()
    return [_repo_dict(r) for r in repos]


@router.post("/repositories")
def add_repository(payload: RepositoryCreateRequest, db: Session = Depends(get_db)):
    repo_id = f"repo_{uuid.uuid4().hex[:10]}"
    try:
        if payload.source_type == "github":
            if not payload.source_url:
                raise ValueError("source_url is required for GitHub repositories.")
            dest, owner, repo_name = clone_github_repository(
                payload.source_url,
                settings.repos_dir,
                branch=payload.branch,
            )
            local_path = str(dest)
            source_url = payload.source_url
            is_sample = False
        elif payload.source_type == "sample":
            dest = ensure_sample_repository()
            owner, repo_name = "chronos-demo", "chronos-payments-demo"
            local_path = str(dest)
            source_url = None
            is_sample = True
        else:
            if not payload.local_path:
                raise ValueError("local_path is required for local repository ingestion.")
            dest = safe_local_git_path(payload.local_path)
            owner = "local"
            repo_name = payload.name or dest.name
            local_path = str(dest)
            source_url = None
            is_sample = False
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    repo_orm = RepositoryORM(
        id=repo_id,
        name=payload.name or repo_name,
        owner=owner,
        source_type=payload.source_type,
        source_url=source_url,
        local_path=local_path,
        default_branch=payload.branch or "main",
        analysis_status="pending",
        is_sample=is_sample,
    )
    db.add(repo_orm)
    db.commit()
    db.refresh(repo_orm)

    try:
        summary = execute_and_persist_repo_analysis(db, repo_orm, max_commits=payload.max_commits)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Repository ingested, but analysis failed: {exc}")

    db.refresh(repo_orm)
    return {"repository": _repo_dict(repo_orm), "analysis": summary}


@router.get("/repositories/{repo_id}")
def get_repository_detail(repo_id: str, db: Session = Depends(get_db)):
    repo = db.query(RepositoryORM).filter(RepositoryORM.id == repo_id).first()
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")
    commits = db.query(CommitORM).filter(CommitORM.repo_id == repo_id).order_by(CommitORM.committed_at.desc()).all()
    symbols = db.query(FunctionSymbolORM).filter(FunctionSymbolORM.repo_id == repo_id).order_by(FunctionSymbolORM.change_count.desc()).all()
    decisions = db.query(DecisionORM).filter(DecisionORM.repo_id == repo_id).all()
    bugs = db.query(BugORM).filter(BugORM.repo_id == repo_id).all()
    experiments = db.query(ExperimentORM).filter(ExperimentORM.repo_id == repo_id).all()
    return {
        "repository": _repo_dict(repo),
        "commits": [_commit_dict(c) for c in commits],
        "functions": [
            {
                "id": s.id,
                "file_path": s.file_path,
                "name": s.name,
                "kind": s.kind,
                "start_line": s.start_line,
                "end_line": s.end_line,
                "signature": s.signature,
                "docstring": s.docstring,
                "language": s.language,
                "introduced_commit": (s.introduced_commit or "")[:8],
                "last_modified_commit": (s.last_modified_commit or "")[:8],
                "change_count": s.change_count,
            }
            for s in symbols
        ],
        "decisions": [_dec_dict(d) for d in decisions],
        "bugs": [_bug_dict(b) for b in bugs],
        "experiments": [_exp_dict(e) for e in experiments],
    }


@router.post("/repositories/{repo_id}/analyze")
def reanalyze_repository(repo_id: str, db: Session = Depends(get_db)):
    repo = db.query(RepositoryORM).filter(RepositoryORM.id == repo_id).first()
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")
    try:
        summary = execute_and_persist_repo_analysis(db, repo)
        db.refresh(repo)
        return {"repository": _repo_dict(repo), "analysis": summary}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@router.delete("/repositories/{repo_id}")
def delete_repository(repo_id: str, db: Session = Depends(get_db)):
    repo = db.query(RepositoryORM).filter(RepositoryORM.id == repo_id).first()
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")
    graph_service.clear_repo(repo_id)
    vector_store.clear_repo(repo_id)
    db.delete(repo)
    db.commit()
    return {"deleted": True, "repo_id": repo_id}


# ---------------------------------------------------------------------------
# Historical Memory (Module 2)
# ---------------------------------------------------------------------------
@router.get("/memory")
def list_memory(
    repo_id: Optional[str] = None,
    provenance: Optional[str] = None,
    category: Optional[str] = None,
    db: Session = Depends(get_db),
):
    dq = db.query(DecisionORM)
    bq = db.query(BugORM)
    if repo_id:
        dq = dq.filter(DecisionORM.repo_id == repo_id)
        bq = bq.filter(BugORM.repo_id == repo_id)
    if provenance and provenance != "all":
        dq = dq.filter(DecisionORM.provenance == provenance)
    decisions = [_dec_dict(d) for d in dq.order_by(DecisionORM.created_at.desc()).all()]
    bugs = [_bug_dict(b) for b in bq.order_by(BugORM.timestamp.desc()).all()]
    if category == "bugs":
        decisions = []
    elif category == "decisions":
        bugs = []
    return {"decisions": decisions, "bugs": bugs}


@router.post("/memory/query")
def query_memory(payload: MemoryQueryRequest, db: Session = Depends(get_db)):
    hits = vector_store.search(
        payload.query,
        repo_id=payload.repo_id,
        category=payload.category,
        limit=payload.limit,
    )
    if not hits:
        answer = "No grounded historical evidence matched this query in the indexed repositories."
        status = "unverified"
    else:
        top = hits[0]
        answer = (
            f"Top grounded match ({top['category']}, score {top['score']}): "
            f"{top['title']} — {top['text'][:320]}"
        )
        status = "historically_supported" if top["score"] >= 0.25 else "partially_supported"
    return {
        "query": payload.query,
        "answer": answer,
        "grounding_status": status,
        "evidence_hits": hits,
    }


# ---------------------------------------------------------------------------
# Temporal Knowledge Graph (Module 3)
# ---------------------------------------------------------------------------
@router.get("/graph")
def get_graph_get(
    repo_id: Optional[str] = None,
    search: Optional[str] = None,
    node_types: Optional[str] = None,
    edge_types: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    focus_node_id: Optional[str] = None,
    max_nodes: int = Query(default=150, ge=10, le=500),
):
    nt = [x.strip() for x in node_types.split(",") if x.strip()] if node_types else None
    et = [x.strip() for x in edge_types.split(",") if x.strip()] if edge_types else None
    data = graph_service.query(
        repo_id=repo_id,
        node_types=nt,
        edge_types=et,
        search=search,
        start_date=start_date,
        end_date=end_date,
        focus_node_id=focus_node_id,
        max_nodes=max_nodes,
    )
    data["available_node_types"] = NODE_TYPES
    data["available_edge_types"] = EDGE_TYPES
    return data


@router.post("/graph/query")
def get_graph_post(payload: GraphQueryRequest):
    data = graph_service.query(**payload.model_dump())
    data["available_node_types"] = NODE_TYPES
    data["available_edge_types"] = EDGE_TYPES
    return data


# ---------------------------------------------------------------------------
# Counterfactual Code Laboratory (Module 4)
# ---------------------------------------------------------------------------
@router.get("/experiments")
def list_experiments(repo_id: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(ExperimentORM)
    if repo_id:
        q = q.filter(ExperimentORM.repo_id == repo_id)
    return [_exp_dict(e) for e in q.order_by(ExperimentORM.created_at.desc()).all()]


@router.get("/experiments/{exp_id}")
def get_experiment(exp_id: str, db: Session = Depends(get_db)):
    exp = db.query(ExperimentORM).filter(ExperimentORM.id == exp_id).first()
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found.")
    return _exp_dict(exp)


@router.post("/experiments/plan")
def plan_experiment(payload: ExperimentPlanRequest, db: Session = Depends(get_db)):
    repo = db.query(RepositoryORM).filter(RepositoryORM.id == payload.repo_id).first()
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")
    built = build_experiment_plan(
        repo_record=_repo_dict(repo),
        experiment_type=payload.experiment_type,
        description=payload.description,
        branch=payload.branch,
        target_commit=payload.target_commit,
        target_file=payload.target_file,
        target_function=payload.target_function,
        title=payload.title,
        custom_patch=payload.custom_patch,
    )
    exp_orm = ExperimentORM(
        id=built["id"],
        repo_id=built["repo_id"],
        title=built["title"],
        question=built["question"],
        branch=built["branch"],
        target_commit=built["target_commit"],
        target_file=built["target_file"],
        target_function=built["target_function"],
        experiment_type=built["experiment_type"],
        description=built["description"],
        custom_patch=built["custom_patch"],
        status=built["status"],
        requires_approval=True,
        plan=built["plan"],
        timeline=built["timeline"],
        execution_mode=built["execution_mode"],
        created_at=built["created_at"],
    )
    db.add(exp_orm)
    db.commit()
    db.refresh(exp_orm)
    return _exp_dict(exp_orm)


@router.post("/repositories/import")
def import_repository(payload: RepositoryCreateRequest, db: Session = Depends(get_db)):
    """Contracted import endpoint returning repository_id, import_status, metadata, and analysis_job_id."""
    res = add_repository(payload, db)
    repo = res["repository"]
    analysis = res["analysis"]
    write_audit_log(
        db,
        action="repository.imported",
        resource_type="repository",
        resource_id=repo["id"],
        repo_id=repo["id"],
        details={"source_type": payload.source_type, "source_url": payload.source_url},
    )
    db.commit()
    return {
        "repository_id": repo["id"],
        "import_status": repo["analysis_status"],
        "analysis_job_id": analysis.get("job_id"),
        "repository": repo,
        "analysis": analysis,
    }


@router.get("/repositories/{repository_id}/history")
def get_repository_history(repository_id: str, limit: int = Query(default=100, ge=1, le=500), db: Session = Depends(get_db)):
    repo = db.query(RepositoryORM).filter(RepositoryORM.id == repository_id).first()
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")
    commits = db.query(CommitORM).filter(CommitORM.repo_id == repository_id).order_by(CommitORM.committed_at.desc()).limit(limit).all()
    return {"repository_id": repository_id, "total": len(commits), "commits": [_commit_dict(c) for c in commits]}


@router.get("/repositories/{repository_id}/decisions")
def get_repository_decisions(repository_id: str, db: Session = Depends(get_db)):
    repo = db.query(RepositoryORM).filter(RepositoryORM.id == repository_id).first()
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")
    decs = db.query(DecisionORM).filter(DecisionORM.repo_id == repository_id).order_by(DecisionORM.created_at.desc()).all()
    return {"repository_id": repository_id, "total": len(decs), "decisions": [_dec_dict(d) for d in decs]}


@router.get("/repositories/{repository_id}/bugs")
def get_repository_bugs(repository_id: str, db: Session = Depends(get_db)):
    repo = db.query(RepositoryORM).filter(RepositoryORM.id == repository_id).first()
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")
    bugs = db.query(BugORM).filter(BugORM.repo_id == repository_id).order_by(BugORM.timestamp.desc()).all()
    return {"repository_id": repository_id, "total": len(bugs), "bugs": [_bug_dict(b) for b in bugs]}


@router.get("/repositories/{repository_id}/invariants")
def get_repository_invariants(repository_id: str, db: Session = Depends(get_db)):
    repo = db.query(RepositoryORM).filter(RepositoryORM.id == repository_id).first()
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")
    invs = db.query(InvariantORM).filter(InvariantORM.repo_id == repository_id).order_by(InvariantORM.confidence.desc()).all()
    return {"repository_id": repository_id, "total": len(invs), "invariants": [_inv_dict(i) for i in invs]}


@router.get("/repositories/{repository_id}/graph")
def get_repository_graph(repository_id: str, max_nodes: int = Query(default=150, ge=10, le=500), db: Session = Depends(get_db)):
    repo = db.query(RepositoryORM).filter(RepositoryORM.id == repository_id).first()
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")
    data = graph_service.query(repo_id=repository_id, max_nodes=max_nodes)
    data["repository_id"] = repository_id
    data["available_node_types"] = NODE_TYPES
    data["available_edge_types"] = EDGE_TYPES
    return data


@router.post("/repositories/{repository_id}/ask")
def ask_repository(repository_id: str, payload: MemoryQueryRequest, db: Session = Depends(get_db)):
    repo = db.query(RepositoryORM).filter(RepositoryORM.id == repository_id).first()
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")
    hits = vector_store.search(payload.query, repo_id=repository_id, category=payload.category, limit=payload.limit)
    if not hits:
        return {
            "repository_id": repository_id,
            "query": payload.query,
            "answer": "Insufficient indexed evidence in this repository to answer the question.",
            "grounding_status": "unverified",
            "confidence": 0.0,
            "evidence_hits": [],
            "limitations": ["No matching commits, decisions, bugs, or invariants found in the semantic index."],
        }
    top = hits[0]
    answer = (
        f"Based on indexed repository evidence ({top['category']}, similarity {top['score']}): "
        f"{top['title']} — {top['text'][:380]}"
    )
    return {
        "repository_id": repository_id,
        "query": payload.query,
        "answer": answer,
        "grounding_status": "historically_supported" if top["score"] >= 0.25 else "partially_supported",
        "confidence": round(min(0.9, float(top["score"])), 2),
        "evidence_hits": hits,
        "limitations": [
            "Answer is grounded strictly in retrieved repository artifacts and does not extrapolate beyond observed commits/docs."
        ],
    }


@router.get("/repositories/{repository_id}/decision-health")
def get_repository_decision_health(repository_id: str, db: Session = Depends(get_db)):
    return list_decision_health(repo_id=repository_id, db=db)


@router.get("/repositories/{repository_id}/risks")
def get_repository_risks(repository_id: str, db: Session = Depends(get_db)):
    return {"repository_id": repository_id, "items": list_risks(repo_id=repository_id, db=db)}


@router.get("/repositories/{repository_id}/verification")
def get_repository_verification(repository_id: str, db: Session = Depends(get_db)):
    return list_verifications(repo_id=repository_id, db=db)


@router.get("/repositories/{repository_id}/evidence")
def get_repository_evidence(repository_id: str, db: Session = Depends(get_db)):
    rows = db.query(EvidenceRecordORM).filter(EvidenceRecordORM.repo_id == repository_id).order_by(EvidenceRecordORM.created_at.desc()).limit(200).all()
    return {
        "repository_id": repository_id,
        "total": len(rows),
        "items": [
            {
                "id": r.id,
                "entity_type": r.entity_type,
                "entity_id": r.entity_id,
                "source_type": r.source_type,
                "source_ref": r.source_ref,
                "excerpt": r.excerpt,
                "reference_verified": r.reference_verified,
                "confidence": r.confidence,
                "observed_at": r.observed_at,
            }
            for r in rows
        ],
    }


@router.get("/jobs/{job_id}")
def get_analysis_job(job_id: str, db: Session = Depends(get_db)):
    job = db.query(RepositoryAnalysisJobORM).filter(RepositoryAnalysisJobORM.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Analysis job not found.")
    return {
        "id": job.id,
        "repo_id": job.repo_id,
        "status": job.status,
        "progress_pct": job.progress_pct,
        "orchestrator_mode": job.orchestrator_mode,
        "summary": job.summary or {},
        "error_message": job.error_message,
        "started_at": job.started_at.isoformat() if job.started_at else None,
        "completed_at": job.completed_at.isoformat() if job.completed_at else None,
    }


@router.get("/audit-logs")
def list_audit_logs(repo_id: Optional[str] = None, limit: int = Query(default=100, ge=1, le=500), db: Session = Depends(get_db)):
    q = db.query(AuditLogORM)
    if repo_id:
        q = q.filter(AuditLogORM.repo_id == repo_id)
    rows = q.order_by(AuditLogORM.created_at.desc()).limit(limit).all()
    return {
        "total": len(rows),
        "items": [
            {
                "id": r.id,
                "actor": r.actor,
                "action": r.action,
                "resource_type": r.resource_type,
                "resource_id": r.resource_id,
                "repo_id": r.repo_id,
                "outcome": r.outcome,
                "details": r.details or {},
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ],
    }


@router.post("/experiments/{exp_id}/approve")
def approve_experiment_only(
    exp_id: str,
    payload: ExperimentApproveRequest,
    db: Session = Depends(get_db),
):
    """Record explicit developer approval (or rejection) before execution."""
    exp = db.query(ExperimentORM).filter(ExperimentORM.id == exp_id).first()
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found.")
    now_iso = datetime.now(timezone.utc).isoformat()
    if not payload.approved:
        exp.status = "rejected"
        exp.timeline = list(exp.timeline or []) + [{
            "step": "rejected",
            "label": f"Rejected by {payload.approved_by}",
            "status": "skipped",
            "timestamp": now_iso,
        }]
        write_audit_log(
            db,
            action="experiment.rejected",
            resource_type="experiment",
            resource_id=exp.id,
            repo_id=exp.repo_id,
            actor=payload.approved_by,
        )
        db.commit()
        db.refresh(exp)
        return _exp_dict(exp)

    exp.approved_by = payload.approved_by
    exp.approved_at = now_iso
    exp.status = "approved"
    exp.timeline = list(exp.timeline or []) + [{
        "step": "approved",
        "label": f"Approved by {payload.approved_by}",
        "status": "completed",
        "timestamp": now_iso,
    }]
    write_audit_log(
        db,
        action="experiment.approved",
        resource_type="experiment",
        resource_id=exp.id,
        repo_id=exp.repo_id,
        actor=payload.approved_by,
        details={"notes": payload.notes or ""},
    )
    db.commit()
    db.refresh(exp)
    return _exp_dict(exp)


@router.post("/experiments/{exp_id}/execute")
def execute_approved_experiment(exp_id: str, db: Session = Depends(get_db)):
    """Execute an explicitly approved counterfactual experiment and record run + result rows."""
    exp = db.query(ExperimentORM).filter(ExperimentORM.id == exp_id).first()
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found.")
    if not exp.approved_at or exp.status in ("awaiting_approval", "rejected"):
        raise HTTPException(
            status_code=409,
            detail="Experiment requires explicit developer approval before execution (call /approve first).",
        )
    repo = db.query(RepositoryORM).filter(RepositoryORM.id == exp.repo_id).first()
    if not repo:
        raise HTTPException(status_code=404, detail="Parent repository not found.")

    exp.status = "running"
    run = ExperimentRunORM(
        id=f"exprun_{uuid.uuid4().hex[:10]}",
        experiment_id=exp.id,
        repo_id=exp.repo_id,
        execution_mode=exp.execution_mode,
        status="running",
        triggered_by=exp.approved_by or "developer",
    )
    db.add(run)
    db.commit()

    result = execute_experiment(_exp_dict(exp), repo.local_path)
    for k, v in result.items():
        setattr(exp, k, v)

    run.status = exp.status
    run.execution_mode = exp.execution_mode
    run.completed_at = datetime.now(timezone.utc)
    db.add(ExperimentResultORM(
        id=f"expres_{uuid.uuid4().hex[:10]}",
        run_id=run.id,
        experiment_id=exp.id,
        baseline_results=result.get("baseline_results", {}),
        modified_results=result.get("modified_results", {}),
        comparison=result.get("comparison", {}),
        limitations=result.get("limitations", []),
        verification_status=result.get("verification_status", "unverified"),
        logs=result.get("logs", ""),
    ))
    write_audit_log(
        db,
        action="experiment.executed",
        resource_type="experiment",
        resource_id=exp.id,
        repo_id=exp.repo_id,
        actor=exp.approved_by or "developer",
        details={"run_id": run.id, "execution_mode": exp.execution_mode, "status": exp.status},
    )
    db.commit()
    db.refresh(exp)

    # Record experiment node in knowledge graph
    enid = f"exp:{exp.id}"
    graph_service.upsert_node(
        enid,
        "Experiment",
        exp.title[:40],
        exp.repo_id,
        properties={"status": exp.status, "execution_mode": exp.execution_mode, "experiment_type": exp.experiment_type},
        timestamp=exp.completed_at,
        verification_status=exp.verification_status,
    )
    if exp.target_file:
        fnid = f"file:{exp.repo_id}:{exp.target_file}"
        if fnid in graph_service._nodes:
            graph_service.upsert_edge(
                enid,
                fnid,
                "VERIFIED_BY",
                exp.repo_id,
                source_evidence=f"Counterfactual experiment {exp.id}",
                timestamp=exp.completed_at,
                confidence=0.9 if exp.execution_mode == "docker_sandbox" else 0.6,
                verification_status=exp.verification_status,
                epistemic_type="experimentally_supported" if exp.execution_mode == "docker_sandbox" else "observed",
            )
    graph_service.commit()
    return _exp_dict(exp)


@router.get("/experiments/{exp_id}/report")
def get_experiment_report(exp_id: str, db: Session = Depends(get_db)):
    exp = db.query(ExperimentORM).filter(ExperimentORM.id == exp_id).first()
    if not exp:
        raise HTTPException(status_code=404, detail="Experiment not found.")
    runs = db.query(ExperimentRunORM).filter(ExperimentRunORM.experiment_id == exp_id).order_by(ExperimentRunORM.created_at.desc()).all()
    return {
        "experiment_id": exp.id,
        "title": exp.title,
        "status": exp.status,
        "execution_mode": exp.execution_mode,
        "verification_status": exp.verification_status,
        "approved_by": exp.approved_by,
        "approved_at": exp.approved_at,
        "comparison": exp.comparison or {},
        "limitations": exp.limitations or [],
        "report": exp.report or {},
        "runs": [
            {
                "id": r.id,
                "status": r.status,
                "execution_mode": r.execution_mode,
                "triggered_by": r.triggered_by,
                "completed_at": r.completed_at.isoformat() if r.completed_at else None,
            }
            for r in runs
        ],
    }


# ---------------------------------------------------------------------------
# Decision Health (Module 5)
# ---------------------------------------------------------------------------
@router.get("/decision-health")
def list_decision_health(repo_id: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(DecisionHealthORM)
    if repo_id:
        q = q.filter(DecisionHealthORM.repo_id == repo_id)
    items = [_health_dict(h) for h in q.order_by(DecisionHealthORM.health_score.asc()).all()]
    summary = {
        "total": len(items),
        "healthy": sum(1 for i in items if i["status"] == "healthy"),
        "review_recommended": sum(1 for i in items if i["status"] == "review_recommended"),
        "potentially_outdated": sum(1 for i in items if i["status"] == "potentially_outdated"),
        "insufficient_evidence": sum(1 for i in items if i["status"] == "insufficient_evidence"),
    }
    return {"summary": summary, "items": items}


# ---------------------------------------------------------------------------
# Hidden Invariants (Module 6)
# ---------------------------------------------------------------------------
@router.get("/invariants")
def list_invariants(repo_id: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(InvariantORM)
    if repo_id:
        q = q.filter(InvariantORM.repo_id == repo_id)
    return [_inv_dict(i) for i in q.order_by(InvariantORM.confidence.desc()).all()]


@router.patch("/invariants/{inv_id}/review")
def update_invariant_review(inv_id: str, review_state: str = Query(...), db: Session = Depends(get_db)):
    if review_state not in ("candidate", "under_review", "accepted", "dismissed"):
        raise HTTPException(status_code=400, detail="Invalid review_state.")
    inv = db.query(InvariantORM).filter(InvariantORM.id == inv_id).first()
    if not inv:
        raise HTTPException(status_code=404, detail="Invariant not found.")
    inv.review_state = review_state
    db.commit()
    db.refresh(inv)
    return _inv_dict(inv)


# ---------------------------------------------------------------------------
# Adversarial Verification (Module 7A)
# ---------------------------------------------------------------------------
@router.get("/verification")
def list_verifications(repo_id: Optional[str] = None, status: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(VerificationORM)
    if repo_id:
        q = q.filter(VerificationORM.repo_id == repo_id)
    if status and status != "all":
        q = q.filter(VerificationORM.status == status)
    items = [_ver_dict(v) for v in q.order_by(VerificationORM.verified_at.desc()).all()]
    summary = {
        "total": len(items),
        "verified": sum(1 for i in items if i["status"] == "verified"),
        "historically_supported": sum(1 for i in items if i["status"] == "historically_supported"),
        "partially_supported": sum(1 for i in items if i["status"] == "partially_supported"),
        "contradicted": sum(1 for i in items if i["status"] == "contradicted"),
        "unverified": sum(1 for i in items if i["status"] == "unverified"),
    }
    return {"summary": summary, "items": items}


# ---------------------------------------------------------------------------
# Future Risk Intelligence (Module 7B)
# ---------------------------------------------------------------------------
@router.get("/risks")
def list_risks(repo_id: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(RiskAssessmentORM)
    if repo_id:
        q = q.filter(RiskAssessmentORM.repo_id == repo_id)
    return [_risk_dict(r) for r in q.order_by(RiskAssessmentORM.created_at.desc()).all()]


@router.post("/risks/analyze")
def analyze_risk(payload: RiskAnalyzeRequest, db: Session = Depends(get_db)):
    repo = db.query(RepositoryORM).filter(RepositoryORM.id == payload.repo_id).first()
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")
    commits = [_commit_dict(c) for c in db.query(CommitORM).filter(CommitORM.repo_id == payload.repo_id).all()]
    bugs = [_bug_dict(b) for b in db.query(BugORM).filter(BugORM.repo_id == payload.repo_id).all()]
    invariants = [_inv_dict(i) for i in db.query(InvariantORM).filter(InvariantORM.repo_id == payload.repo_id).all()]
    result = analyze_change_risk(
        repo_id=payload.repo_id,
        description=payload.description,
        target_files=payload.target_files,
        archaeology_summary=_repo_dict(repo),
        commits=[dict(c, changed_file_paths=[cf["path"] for cf in c.get("changed_files", [])]) for c in commits],
        bugs=bugs,
        invariants=invariants,
        branch=payload.branch,
        target_commit=payload.target_commit,
        proposed_diff=payload.proposed_diff,
    )
    row = RiskAssessmentORM(**result)
    db.add(row)
    db.commit()
    db.refresh(row)
    return _risk_dict(row)


# ---------------------------------------------------------------------------
# Agents Control Center
# ---------------------------------------------------------------------------
@router.get("/agents")
def get_agents_overview(db: Session = Depends(get_db)):
    runs = db.query(AgentRunORM).order_by(AgentRunORM.started_at.desc()).limit(10).all()
    latest = runs[0] if runs else None
    states = latest.agent_states if latest else {}
    agents_out = []
    for ag in AGENT_REGISTRY:
        st = states.get(ag["id"], {"status": "idle", "last_run": None, "duration_ms": 0, "summary": "Awaiting execution.", "evidence_count": 0})
        agents_out.append({**ag, **st})
    return {
        "orchestrator_mode": latest.orchestrator_mode if latest else "langgraph_ready",
        "agents": agents_out,
        "runs": [
            {
                "id": r.id,
                "repo_id": r.repo_id,
                "workflow_type": r.workflow_type,
                "status": r.status,
                "orchestrator_mode": r.orchestrator_mode,
                "steps": r.steps or [],
                "started_at": r.started_at,
                "completed_at": r.completed_at,
            }
            for r in runs
        ],
    }


# ---------------------------------------------------------------------------
# Reports Center
# ---------------------------------------------------------------------------
@router.get("/reports")
def list_reports(repo_id: Optional[str] = None, db: Session = Depends(get_db)):
    q = db.query(ReportORM)
    if repo_id:
        q = q.filter(ReportORM.repo_id == repo_id)
    rows = q.order_by(ReportORM.created_at.desc()).all()
    return [
        {
            "id": r.id,
            "repo_id": r.repo_id,
            "report_type": r.report_type,
            "title": r.title,
            "format_available": r.format_available or ["markdown"],
            "markdown_content": r.markdown_content or "",
            "status": r.status,
            "created_at": r.created_at,
        }
        for r in rows
    ]


@router.post("/reports/generate")
def create_report(payload: ReportGenerateRequest, db: Session = Depends(get_db)):
    repo = db.query(RepositoryORM).filter(RepositoryORM.id == payload.repo_id).first()
    if not repo:
        raise HTTPException(status_code=404, detail="Repository not found.")
    decisions = [_dec_dict(d) for d in db.query(DecisionORM).filter(DecisionORM.repo_id == payload.repo_id).all()]
    bugs = [_bug_dict(b) for b in db.query(BugORM).filter(BugORM.repo_id == payload.repo_id).all()]
    invariants = [_inv_dict(i) for i in db.query(InvariantORM).filter(InvariantORM.repo_id == payload.repo_id).all()]
    health = [_health_dict(h) for h in db.query(DecisionHealthORM).filter(DecisionHealthORM.repo_id == payload.repo_id).all()]
    verifications = [_ver_dict(v) for v in db.query(VerificationORM).filter(VerificationORM.repo_id == payload.repo_id).all()]
    exp_d = None
    if payload.experiment_id:
        e = db.query(ExperimentORM).filter(ExperimentORM.id == payload.experiment_id).first()
        exp_d = _exp_dict(e) if e else None
    risk_d = None
    if payload.risk_id:
        rk = db.query(RiskAssessmentORM).filter(RiskAssessmentORM.id == payload.risk_id).first()
        risk_d = _risk_dict(rk) if rk else None

    built = generate_markdown_and_pdf(
        repo=_repo_dict(repo),
        report_type=payload.report_type,
        title=payload.title,
        decisions=decisions,
        bugs=bugs,
        invariants=invariants,
        health=health,
        verifications=verifications,
        experiment=exp_d,
        risk=risk_d,
    )
    row = ReportORM(**built)
    db.add(row)
    db.commit()
    return {
        "id": row.id,
        "repo_id": row.repo_id,
        "report_type": row.report_type,
        "title": row.title,
        "format_available": row.format_available,
        "markdown_content": row.markdown_content,
        "status": row.status,
        "created_at": row.created_at,
    }


@router.get("/reports/{report_id}/download")
def download_report(report_id: str, fmt: str = Query(default="markdown"), db: Session = Depends(get_db)):
    row = db.query(ReportORM).filter(ReportORM.id == report_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Report not found.")
    if fmt == "pdf":
        if not row.pdf_path or not Path(row.pdf_path).exists():
            raise HTTPException(status_code=404, detail="PDF file unavailable for this report.")
        return FileResponse(row.pdf_path, media_type="application/pdf", filename=f"{row.id}.pdf")
    return PlainTextResponse(
        row.markdown_content or "",
        media_type="text/markdown",
        headers={"Content-Disposition": f'attachment; filename="{row.id}.md"'},
    )


# ---------------------------------------------------------------------------
# Settings & System Status
# ---------------------------------------------------------------------------
@router.get("/settings/status")
def get_settings_status():
    return {
        "workspace_name": settings.workspace_name,
        "llm": llm_service.status(),
        "github": {
            "token_configured": bool(settings.github_token),
            "mode": "authenticated" if settings.github_token else "public_read_only",
        },
        "security": {
            "docker_available": is_docker_available(),
            "network_disabled": settings.experiment_network_disabled,
            "cpu_limit": settings.experiment_cpu_limit,
            "memory_limit": settings.experiment_memory_limit,
            "timeout_seconds": settings.experiment_timeout_seconds,
            "require_approval": settings.experiment_require_approval,
            "sandbox_image": settings.docker_sandbox_image,
        },
        "databases": {
            "relational": {
                "backend": "postgresql" if settings.database_url.startswith("postgres") else "sqlite",
                "connected": True,
                "label": "PostgreSQL" if settings.database_url.startswith("postgres") else "SQLite (local dev)",
            },
            "graph": graph_service.status(),
            "vector": vector_store.status(),
        },
    }


@router.patch("/settings")
def update_settings(payload: SettingsUpdateRequest):
    if payload.workspace_name is not None:
        settings.workspace_name = payload.workspace_name
    if payload.default_llm_provider is not None:
        settings.default_llm_provider = payload.default_llm_provider
    if payload.experiment_timeout_seconds is not None:
        settings.experiment_timeout_seconds = payload.experiment_timeout_seconds
    if payload.experiment_memory_limit is not None:
        settings.experiment_memory_limit = payload.experiment_memory_limit
    if payload.experiment_cpu_limit is not None:
        settings.experiment_cpu_limit = payload.experiment_cpu_limit
    if payload.experiment_network_disabled is not None:
        settings.experiment_network_disabled = payload.experiment_network_disabled
    if payload.experiment_require_approval is not None:
        settings.experiment_require_approval = payload.experiment_require_approval
    return get_settings_status()
