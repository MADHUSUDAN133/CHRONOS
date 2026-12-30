from __future__ import annotations

from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
    create_engine,
)
from sqlalchemy.orm import DeclarativeBase, relationship, sessionmaker

from app.config import settings


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _build_engine():
    is_sqlite = settings.database_url.startswith("sqlite")
    if is_sqlite:
        return create_engine(
            settings.database_url,
            connect_args={"check_same_thread": False},
            future=True,
        )
    # PostgreSQL production-ready connection pooling
    return create_engine(
        settings.database_url,
        pool_size=10,
        max_overflow=20,
        pool_pre_ping=True,
        pool_recycle=1800,
        future=True,
    )


engine = _build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


class Base(DeclarativeBase):
    pass


class TimestampMixin:
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False)


class UserORM(Base, TimestampMixin):
    __tablename__ = "users"

    id = Column(String(64), primary_key=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    display_name = Column(String(200), nullable=False)
    role = Column(String(32), default="engineer", nullable=False)  # admin | engineer | viewer
    is_active = Column(Boolean, default=True, nullable=False)

    repository_access = relationship("RepositoryAccessORM", back_populates="user", cascade="all, delete-orphan")


class RepositoryORM(Base, TimestampMixin):
    __tablename__ = "repositories"

    id = Column(String(64), primary_key=True)
    name = Column(String(200), nullable=False)
    owner = Column(String(200), default="local", nullable=False)
    source_type = Column(String(32), nullable=False)  # github | local | sample
    source_url = Column(String(500), nullable=True)
    local_path = Column(String(1000), nullable=False)
    default_branch = Column(String(120), default="main", nullable=False)
    latest_commit = Column(String(64), nullable=True)
    languages = Column(JSON, default=dict)
    branches = Column(JSON, default=list)
    tags = Column(JSON, default=list)
    dependencies = Column(JSON, default=list)
    test_files = Column(JSON, default=list)
    doc_files = Column(JSON, default=list)
    file_tree = Column(JSON, default=list)
    imports = Column(JSON, default=list)
    readme_summary = Column(Text, default="")
    total_commits = Column(Integer, default=0)
    total_files = Column(Integer, default=0)
    total_functions = Column(Integer, default=0)
    analysis_status = Column(String(32), default="pending", index=True)  # pending | running | completed | error
    analysis_error = Column(Text, nullable=True)
    is_sample = Column(Boolean, default=False)
    last_analyzed_at = Column(DateTime(timezone=True), nullable=True)

    access_entries = relationship("RepositoryAccessORM", back_populates="repository", cascade="all, delete-orphan")
    analysis_jobs = relationship("RepositoryAnalysisJobORM", back_populates="repository", cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_repositories_owner_name", "owner", "name"),
    )


class RepositoryAccessORM(Base, TimestampMixin):
    __tablename__ = "repository_access"

    id = Column(String(64), primary_key=True)
    repo_id = Column(String(64), ForeignKey("repositories.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    permission = Column(String(32), default="write", nullable=False)  # read | write | admin

    repository = relationship("RepositoryORM", back_populates="access_entries")
    user = relationship("UserORM", back_populates="repository_access")

    __table_args__ = (
        UniqueConstraint("repo_id", "user_id", name="uq_repo_user_access"),
    )


class RepositoryAnalysisJobORM(Base, TimestampMixin):
    __tablename__ = "repository_analysis_jobs"

    id = Column(String(64), primary_key=True)
    repo_id = Column(String(64), ForeignKey("repositories.id", ondelete="CASCADE"), nullable=False, index=True)
    status = Column(String(32), default="queued", nullable=False, index=True)  # queued | running | completed | failed
    progress_pct = Column(Integer, default=0, nullable=False)
    orchestrator_mode = Column(String(64), default="langgraph", nullable=True)
    summary = Column(JSON, default=dict)
    error_message = Column(Text, nullable=True)
    started_at = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    repository = relationship("RepositoryORM", back_populates="analysis_jobs")


class CommitORM(Base):
    __tablename__ = "commits"

    id = Column(String(128), primary_key=True)  # repo_id:sha
    repo_id = Column(String(64), ForeignKey("repositories.id", ondelete="CASCADE"), nullable=False, index=True)
    sha = Column(String(64), nullable=False, index=True)
    short_sha = Column(String(12), nullable=False)
    author_name = Column(String(200))
    author_email = Column(String(200))
    message = Column(Text)
    summary = Column(String(500))
    committed_at = Column(String(64), index=True)
    parents = Column(JSON, default=list)
    changed_files = Column(JSON, default=list)
    insertions = Column(Integer, default=0)
    deletions = Column(Integer, default=0)
    diff_preview = Column(Text, default="")
    tags = Column(JSON, default=list)
    classification = Column(String(64), default="chore", index=True)

    __table_args__ = (
        UniqueConstraint("repo_id", "sha", name="uq_commit_repo_sha"),
    )


class FunctionSymbolORM(Base):
    __tablename__ = "function_symbols"

    id = Column(String(196), primary_key=True)
    repo_id = Column(String(64), ForeignKey("repositories.id", ondelete="CASCADE"), nullable=False, index=True)
    file_path = Column(String(500), index=True)
    name = Column(String(200), index=True)
    kind = Column(String(32), default="function")
    start_line = Column(Integer, default=1)
    end_line = Column(Integer, default=1)
    signature = Column(String(500), default="")
    docstring = Column(Text, default="")
    language = Column(String(64), default="python")
    introduced_commit = Column(String(64), nullable=True)
    last_modified_commit = Column(String(64), nullable=True)
    change_count = Column(Integer, default=1)


class DecisionORM(Base):
    __tablename__ = "decisions"

    id = Column(String(64), primary_key=True)
    repo_id = Column(String(64), ForeignKey("repositories.id", ondelete="CASCADE"), nullable=False, index=True)
    decision_code = Column(String(32), index=True)
    decision = Column(String(500), nullable=False)
    reason = Column(Text, nullable=False)
    provenance = Column(String(48), default="weakly_inferred", index=True)
    related_files = Column(JSON, default=list)
    related_functions = Column(JSON, default=list)
    related_commit = Column(String(64), nullable=True)
    source_evidence = Column(JSON, default=list)
    validity_conditions = Column(JSON, default=list)
    confidence = Column(Float, default=0.5)
    verification_status = Column(String(48), default="unverified", index=True)
    created_at = Column(String(64))


class BugORM(Base):
    __tablename__ = "bugs"

    id = Column(String(64), primary_key=True)
    repo_id = Column(String(64), ForeignKey("repositories.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(500), nullable=False)
    summary = Column(Text)
    fix_commit = Column(String(64), index=True)
    introduced_by_commit = Column(String(64), nullable=True)
    affected_files = Column(JSON, default=list)
    affected_functions = Column(JSON, default=list)
    related_tests = Column(JSON, default=list)
    evidence = Column(JSON, default=list)
    timestamp = Column(String(64))
    confidence = Column(Float, default=0.7)
    verification_status = Column(String(48), default="historically_supported")


class InvariantORM(Base):
    __tablename__ = "invariants"

    id = Column(String(64), primary_key=True)
    repo_id = Column(String(64), ForeignKey("repositories.id", ondelete="CASCADE"), nullable=False, index=True)
    proposed_rule = Column(Text, nullable=False)
    rationale = Column(Text)
    pattern_type = Column(String(64), index=True)
    supporting_files = Column(JSON, default=list)
    supporting_functions = Column(JSON, default=list)
    supporting_commits = Column(JSON, default=list)
    historical_examples = Column(JSON, default=list)
    counterexamples = Column(JSON, default=list)
    support_count = Column(Integer, default=0)
    co_change_ratio = Column(Float, default=0.0)
    confidence = Column(Float, default=0.5)
    verification_status = Column(String(48), default="partially_supported")
    review_state = Column(String(32), default="candidate", index=True)
    suggested_test = Column(Text, nullable=True)


class DecisionHealthORM(Base):
    __tablename__ = "decision_health"

    id = Column(String(64), primary_key=True)
    repo_id = Column(String(64), ForeignKey("repositories.id", ondelete="CASCADE"), nullable=False, index=True)
    decision_id = Column(String(64), index=True)
    decision_title = Column(String(500))
    original_date = Column(String(64), nullable=True)
    health_score = Column(Float, default=100.0)
    status = Column(String(48), default="healthy", index=True)
    factors = Column(JSON, default=list)
    detected_changes = Column(JSON, default=list)
    validity_conditions = Column(JSON, default=list)
    formula_explanation = Column(Text)
    recommended_action = Column(Text)
    evaluated_at = Column(String(64))


class VerificationORM(Base):
    __tablename__ = "verifications"

    id = Column(String(64), primary_key=True)
    repo_id = Column(String(64), ForeignKey("repositories.id", ondelete="CASCADE"), nullable=False, index=True)
    target_type = Column(String(48), index=True)
    target_id = Column(String(64), index=True)
    original_claim = Column(Text)
    claim_type = Column(String(64))
    initial_confidence = Column(Float, default=0.5)
    adjusted_confidence = Column(Float, default=0.5)
    status = Column(String(48), default="unverified", index=True)
    checks = Column(JSON, default=list)
    supporting_evidence = Column(JSON, default=list)
    contradictory_evidence = Column(JSON, default=list)
    missing_evidence = Column(JSON, default=list)
    verifier_notes = Column(Text)
    verified_at = Column(String(64))


class EvidenceRecordORM(Base, TimestampMixin):
    __tablename__ = "evidence_records"

    id = Column(String(64), primary_key=True)
    repo_id = Column(String(64), ForeignKey("repositories.id", ondelete="CASCADE"), nullable=False, index=True)
    entity_type = Column(String(48), nullable=False, index=True)  # decision | bug | invariant | experiment | risk
    entity_id = Column(String(64), nullable=False, index=True)
    source_type = Column(String(48), nullable=False)  # commit | file | function | issue | test | doc | experiment
    source_ref = Column(String(500), nullable=False)
    excerpt = Column(Text, default="")
    reference_verified = Column(Boolean, default=True, nullable=False)
    confidence = Column(Float, default=0.75)
    observed_at = Column(String(64), nullable=True)


class ExperimentORM(Base):
    __tablename__ = "experiments"

    id = Column(String(64), primary_key=True)
    repo_id = Column(String(64), ForeignKey("repositories.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(300), nullable=False)
    question = Column(Text)
    branch = Column(String(120), default="main")
    target_commit = Column(String(64), nullable=True)
    target_file = Column(String(500), nullable=True)
    target_function = Column(String(200), nullable=True)
    experiment_type = Column(String(64), nullable=False)
    description = Column(Text)
    custom_patch = Column(Text, nullable=True)
    status = Column(String(48), default="awaiting_approval", index=True)
    requires_approval = Column(Boolean, default=True)
    approved_by = Column(String(120), nullable=True)
    approved_at = Column(String(64), nullable=True)
    plan = Column(JSON, default=dict)
    timeline = Column(JSON, default=list)
    original_code = Column(Text, default="")
    counterfactual_code = Column(Text, default="")
    unified_diff = Column(Text, default="")
    baseline_results = Column(JSON, default=dict)
    modified_results = Column(JSON, default=dict)
    comparison = Column(JSON, default=dict)
    logs = Column(Text, default="")
    limitations = Column(JSON, default=list)
    verification_status = Column(String(48), default="unverified")
    report = Column(JSON, default=dict)
    execution_mode = Column(String(48), default="docker_sandbox")
    created_at = Column(String(64))
    completed_at = Column(String(64), nullable=True)

    runs = relationship("ExperimentRunORM", back_populates="experiment", cascade="all, delete-orphan")


class ExperimentRunORM(Base, TimestampMixin):
    __tablename__ = "experiment_runs"

    id = Column(String(64), primary_key=True)
    experiment_id = Column(String(64), ForeignKey("experiments.id", ondelete="CASCADE"), nullable=False, index=True)
    repo_id = Column(String(64), ForeignKey("repositories.id", ondelete="CASCADE"), nullable=False, index=True)
    execution_mode = Column(String(48), nullable=False)
    status = Column(String(48), nullable=False, index=True)
    triggered_by = Column(String(120), default="developer")
    started_at = Column(DateTime(timezone=True), default=utc_now)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    experiment = relationship("ExperimentORM", back_populates="runs")
    results = relationship("ExperimentResultORM", back_populates="run", cascade="all, delete-orphan")


class ExperimentResultORM(Base, TimestampMixin):
    __tablename__ = "experiment_results"

    id = Column(String(64), primary_key=True)
    run_id = Column(String(64), ForeignKey("experiment_runs.id", ondelete="CASCADE"), nullable=False, index=True)
    experiment_id = Column(String(64), ForeignKey("experiments.id", ondelete="CASCADE"), nullable=False, index=True)
    baseline_results = Column(JSON, default=dict)
    modified_results = Column(JSON, default=dict)
    comparison = Column(JSON, default=dict)
    limitations = Column(JSON, default=list)
    verification_status = Column(String(48), default="unverified")
    logs = Column(Text, default="")

    run = relationship("ExperimentRunORM", back_populates="results")


class RiskAssessmentORM(Base):
    __tablename__ = "risk_assessments"

    id = Column(String(64), primary_key=True)
    repo_id = Column(String(64), ForeignKey("repositories.id", ondelete="CASCADE"), nullable=False, index=True)
    description = Column(Text)
    branch = Column(String(120), nullable=True)
    target_commit = Column(String(64), nullable=True)
    target_files = Column(JSON, default=list)
    overall_level = Column(String(32), index=True)
    score = Column(Float, default=0.0)
    score_formula = Column(Text)
    factors = Column(JSON, default=list)
    affected_components = Column(JSON, default=list)
    historical_bugs = Column(JSON, default=list)
    related_invariants = Column(JSON, default=list)
    recommended_tests = Column(JSON, default=list)
    evidence = Column(JSON, default=list)
    uncertainties = Column(JSON, default=list)
    confidence = Column(Float, default=0.5)
    created_at = Column(String(64))


class AgentRunORM(Base):
    __tablename__ = "agent_runs"

    id = Column(String(64), primary_key=True)
    repo_id = Column(String(64), nullable=True, index=True)
    job_id = Column(String(64), nullable=True, index=True)
    workflow_type = Column(String(64))
    status = Column(String(32), default="completed", index=True)
    active_agent = Column(String(64), nullable=True)
    orchestrator_mode = Column(String(48), default="langgraph")
    steps = Column(JSON, default=list)
    agent_states = Column(JSON, default=dict)
    started_at = Column(String(64))
    completed_at = Column(String(64), nullable=True)

    executions = relationship("AgentExecutionORM", back_populates="agent_run", cascade="all, delete-orphan")


class AgentExecutionORM(Base, TimestampMixin):
    __tablename__ = "agent_executions"

    id = Column(String(64), primary_key=True)
    run_id = Column(String(64), ForeignKey("agent_runs.id", ondelete="CASCADE"), nullable=False, index=True)
    repo_id = Column(String(64), nullable=True, index=True)
    agent_name = Column(String(80), nullable=False, index=True)
    tool_name = Column(String(120), nullable=True)
    status = Column(String(32), nullable=False)
    duration_ms = Column(Integer, default=0)
    evidence_count = Column(Integer, default=0)
    summary = Column(Text, default="")
    error_message = Column(Text, nullable=True)

    agent_run = relationship("AgentRunORM", back_populates="executions")


class ReportORM(Base):
    __tablename__ = "reports"

    id = Column(String(64), primary_key=True)
    repo_id = Column(String(64), ForeignKey("repositories.id", ondelete="CASCADE"), nullable=False, index=True)
    report_type = Column(String(64), nullable=False)
    title = Column(String(300), nullable=False)
    format_available = Column(JSON, default=lambda: ["markdown", "pdf"])
    markdown_content = Column(Text, default="")
    pdf_path = Column(String(1000), nullable=True)
    status = Column(String(32), default="generated")
    created_at = Column(String(64))


class AuditLogORM(Base):
    __tablename__ = "audit_logs"

    id = Column(String(64), primary_key=True)
    actor = Column(String(120), default="developer", nullable=False)
    action = Column(String(100), nullable=False, index=True)
    resource_type = Column(String(64), nullable=False, index=True)
    resource_id = Column(String(128), nullable=False, index=True)
    repo_id = Column(String(64), nullable=True, index=True)
    outcome = Column(String(32), default="success", nullable=False)
    details = Column(JSON, default=dict)
    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False, index=True)


def init_db() -> None:
    Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
