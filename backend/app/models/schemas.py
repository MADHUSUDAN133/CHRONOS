from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


ProvenanceType = Literal[
    "explicitly_documented",
    "strongly_inferred",
    "weakly_inferred",
    "unknown",
]

VerificationStatusType = Literal[
    "verified",
    "historically_supported",
    "partially_supported",
    "contradicted",
    "unverified",
]

EpistemicType = Literal[
    "observed",
    "inferred_causal",
    "experimentally_supported",
]

DecisionHealthStatusType = Literal[
    "healthy",
    "review_recommended",
    "potentially_outdated",
    "insufficient_evidence",
]

ExperimentType = Literal[
    "revert_commit",
    "remove_function",
    "modify_function",
    "change_config",
    "remove_dependency",
    "custom_intervention",
]


class EvidenceRef(BaseModel):
    evidence_id: str
    source_type: Literal["commit", "file", "function", "issue", "pull_request", "test", "doc", "config", "experiment"]
    source_ref: str
    excerpt: str
    timestamp: Optional[str] = None
    url: Optional[str] = None


class RepositoryCreateRequest(BaseModel):
    name: Optional[str] = None
    source_type: Literal["github", "local", "sample"] = "github"
    source_url: Optional[str] = None
    local_path: Optional[str] = None
    branch: Optional[str] = None
    max_commits: int = Field(default=120, ge=5, le=500)


class DecisionRecord(BaseModel):
    decision_id: str
    repo_id: str
    decision: str
    reason: str
    provenance: ProvenanceType
    related_files: List[str] = Field(default_factory=list)
    related_functions: List[str] = Field(default_factory=list)
    related_commit: Optional[str] = None
    source_evidence: List[EvidenceRef] = Field(default_factory=list)
    validity_conditions: List[str] = Field(default_factory=list)
    confidence: float = Field(ge=0.0, le=1.0)
    verification_status: VerificationStatusType = "unverified"
    created_at: str = Field(default_factory=utc_now_iso)


class BugRecord(BaseModel):
    bug_id: str
    repo_id: str
    title: str
    summary: str
    fix_commit: str
    introduced_by_commit: Optional[str] = None
    affected_files: List[str] = Field(default_factory=list)
    affected_functions: List[str] = Field(default_factory=list)
    related_tests: List[str] = Field(default_factory=list)
    evidence: List[EvidenceRef] = Field(default_factory=list)
    timestamp: str
    confidence: float = Field(ge=0.0, le=1.0)
    verification_status: VerificationStatusType = "historically_supported"


class InvariantRecord(BaseModel):
    invariant_id: str
    repo_id: str
    proposed_rule: str
    rationale: str
    pattern_type: Literal["co_modified_files", "co_modified_functions", "config_pair", "test_coupling", "regression_pattern"]
    supporting_files: List[str] = Field(default_factory=list)
    supporting_functions: List[str] = Field(default_factory=list)
    supporting_commits: List[str] = Field(default_factory=list)
    historical_examples: List[Dict[str, Any]] = Field(default_factory=list)
    counterexamples: List[Dict[str, Any]] = Field(default_factory=list)
    support_count: int = 0
    co_change_ratio: float = Field(ge=0.0, le=1.0, default=0.0)
    confidence: float = Field(ge=0.0, le=1.0)
    verification_status: VerificationStatusType = "partially_supported"
    review_state: Literal["candidate", "under_review", "accepted", "dismissed"] = "candidate"
    suggested_test: Optional[str] = None


class HealthFactor(BaseModel):
    factor: str
    label: str
    score: float = Field(ge=0.0, le=100.0)
    weight: float = Field(ge=0.0, le=1.0)
    status: Literal["ok", "warning", "critical", "unknown"]
    details: str
    evidence_refs: List[str] = Field(default_factory=list)


class DecisionHealthRecord(BaseModel):
    health_id: str
    repo_id: str
    decision_id: str
    decision_title: str
    original_date: Optional[str] = None
    health_score: float = Field(ge=0.0, le=100.0)
    status: DecisionHealthStatusType
    factors: List[HealthFactor] = Field(default_factory=list)
    detected_changes: List[str] = Field(default_factory=list)
    validity_conditions: List[str] = Field(default_factory=list)
    formula_explanation: str
    recommended_action: str
    evaluated_at: str = Field(default_factory=utc_now_iso)


class VerificationRecord(BaseModel):
    verification_id: str
    repo_id: str
    target_type: Literal["decision", "bug", "invariant", "experiment", "risk"]
    target_id: str
    original_claim: str
    claim_type: str
    initial_confidence: float = Field(ge=0.0, le=1.0)
    adjusted_confidence: float = Field(ge=0.0, le=1.0)
    status: VerificationStatusType
    checks: List[Dict[str, Any]] = Field(default_factory=list)
    supporting_evidence: List[str] = Field(default_factory=list)
    contradictory_evidence: List[str] = Field(default_factory=list)
    missing_evidence: List[str] = Field(default_factory=list)
    verifier_notes: str
    verified_at: str = Field(default_factory=utc_now_iso)


class ExperimentPlanRequest(BaseModel):
    repo_id: str
    title: Optional[str] = None
    branch: Optional[str] = None
    target_commit: Optional[str] = None
    target_file: Optional[str] = None
    target_function: Optional[str] = None
    experiment_type: ExperimentType = "remove_function"
    description: str
    custom_patch: Optional[str] = None


class ExperimentApproveRequest(BaseModel):
    approved: bool = True
    approved_by: str = "developer"
    notes: Optional[str] = None


class RiskAnalyzeRequest(BaseModel):
    repo_id: str
    branch: Optional[str] = None
    target_commit: Optional[str] = None
    target_files: List[str] = Field(default_factory=list)
    proposed_diff: Optional[str] = None
    description: str


class MemoryQueryRequest(BaseModel):
    repo_id: Optional[str] = None
    query: str
    category: Optional[str] = None
    limit: int = Field(default=12, ge=1, le=50)


class ReportGenerateRequest(BaseModel):
    repo_id: str
    report_type: Literal[
        "repository_analysis",
        "engineering_decisions",
        "counterfactual_experiment",
        "hidden_invariants",
        "decision_health",
        "change_risk",
    ]
    experiment_id: Optional[str] = None
    risk_id: Optional[str] = None
    title: Optional[str] = None


class GraphQueryRequest(BaseModel):
    repo_id: Optional[str] = None
    node_types: Optional[List[str]] = None
    edge_types: Optional[List[str]] = None
    search: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    focus_node_id: Optional[str] = None
    max_nodes: int = Field(default=150, ge=10, le=500)


class AgentExecutionStep(BaseModel):
    step_id: str
    agent_name: str
    status: Literal["started", "tool_invoked", "completed", "skipped", "waiting_approval", "error"]
    message: str
    tool_name: Optional[str] = None
    duration_ms: Optional[int] = None
    evidence_count: int = 0
    timestamp: str = Field(default_factory=utc_now_iso)


class SettingsUpdateRequest(BaseModel):
    workspace_name: Optional[str] = None
    default_llm_provider: Optional[str] = None
    experiment_timeout_seconds: Optional[int] = Field(default=None, ge=10, le=300)
    experiment_memory_limit: Optional[str] = None
    experiment_cpu_limit: Optional[str] = None
    experiment_network_disabled: Optional[bool] = None
    experiment_require_approval: Optional[bool] = None
