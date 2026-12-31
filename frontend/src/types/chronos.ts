export interface EvidenceRef {
  evidence_id: string;
  source_type: string;
  source_ref: string;
  excerpt: string;
  timestamp?: string | null;
  url?: string | null;
}

export interface Repository {
  id: string;
  name: string;
  owner: string;
  source_type: "github" | "local" | "sample";
  source_url?: string | null;
  default_branch: string;
  latest_commit?: string | null;
  languages: Record<string, number>;
  branches: string[];
  tags: string[];
  dependencies: Array<{ name: string; version: string; ecosystem: string; source_file: string }>;
  test_files: string[];
  doc_files: string[];
  file_tree: Array<{ path: string; size: number; language: string; is_test: boolean; is_doc: boolean; is_config: boolean }>;
  imports: Array<{ source_file: string; target_module: string; language: string }>;
  readme_summary: string;
  total_commits: number;
  total_files: number;
  total_functions: number;
  analysis_status: "pending" | "running" | "completed" | "error";
  analysis_error?: string | null;
  is_sample: boolean;
  last_analyzed_at?: string | null;
  created_at?: string | null;
}

export interface CommitRecord {
  id: string;
  repo_id: string;
  sha: string;
  short_sha: string;
  author_name: string;
  author_email: string;
  message: string;
  summary: string;
  committed_at: string;
  parents: string[];
  changed_files: Array<{ path: string; insertions: number; deletions: number; language: string }>;
  insertions: number;
  deletions: number;
  diff_preview: string;
  tags: string[];
  classification: string;
}

export interface FunctionSymbol {
  id: string;
  file_path: string;
  name: string;
  kind: string;
  start_line: number;
  end_line: number;
  signature: string;
  docstring: string;
  language: string;
  introduced_commit: string;
  last_modified_commit: string;
  change_count: number;
}

export interface DecisionRecord {
  id: string;
  decision_code: string;
  repo_id: string;
  decision: string;
  reason: string;
  provenance: "explicitly_documented" | "strongly_inferred" | "weakly_inferred" | "unknown";
  related_files: string[];
  related_functions: string[];
  related_commit?: string | null;
  source_evidence: EvidenceRef[];
  validity_conditions: string[];
  confidence: number;
  verification_status: string;
  created_at?: string | null;
}

export interface BugRecord {
  id: string;
  repo_id: string;
  title: string;
  summary: string;
  fix_commit: string;
  introduced_by_commit?: string | null;
  affected_files: string[];
  affected_functions: string[];
  related_tests: string[];
  evidence: EvidenceRef[];
  timestamp: string;
  confidence: number;
  verification_status: string;
}

export interface InvariantRecord {
  id: string;
  repo_id: string;
  proposed_rule: string;
  rationale: string;
  pattern_type: string;
  supporting_files: string[];
  supporting_functions: string[];
  supporting_commits: string[];
  historical_examples: Array<{ commit: string; summary: string; timestamp: string; classification: string }>;
  counterexamples: Array<{ commit: string; only_changed: string; summary: string; timestamp: string; classification: string }>;
  support_count: number;
  co_change_ratio: number;
  confidence: number;
  verification_status: string;
  review_state: "candidate" | "under_review" | "accepted" | "dismissed";
  suggested_test?: string | null;
}

export interface HealthFactor {
  factor: string;
  label: string;
  score: number;
  weight: number;
  status: "ok" | "warning" | "critical" | "unknown";
  details: string;
  evidence_refs: string[];
}

export interface DecisionHealthRecord {
  id: string;
  repo_id: string;
  decision_id: string;
  decision_title: string;
  original_date?: string | null;
  health_score: number;
  status: "healthy" | "review_recommended" | "potentially_outdated" | "insufficient_evidence";
  factors: HealthFactor[];
  detected_changes: string[];
  validity_conditions: string[];
  formula_explanation: string;
  recommended_action: string;
  evaluated_at: string;
}

export interface VerificationRecord {
  id: string;
  repo_id: string;
  target_type: string;
  target_id: string;
  original_claim: string;
  claim_type: string;
  initial_confidence: number;
  adjusted_confidence: number;
  status: string;
  checks: Array<{ check: string; passed: boolean; detail: string }>;
  supporting_evidence: string[];
  contradictory_evidence: string[];
  missing_evidence: string[];
  verifier_notes: string;
  verified_at: string;
}

export interface ExperimentRecord {
  id: string;
  repo_id: string;
  title: string;
  question: string;
  branch: string;
  target_commit?: string | null;
  target_file?: string | null;
  target_function?: string | null;
  experiment_type: string;
  description: string;
  status: string;
  requires_approval: boolean;
  approved_by?: string | null;
  approved_at?: string | null;
  plan: Record<string, any>;
  timeline: Array<{ step: string; label: string; status: string; timestamp: string }>;
  original_code: string;
  counterfactual_code: string;
  unified_diff: string;
  baseline_results: Record<string, any>;
  modified_results: Record<string, any>;
  comparison: Record<string, any>;
  logs: string;
  limitations: string[];
  verification_status: string;
  report: Record<string, any>;
  execution_mode: string;
  created_at: string;
  completed_at?: string | null;
}

export interface RiskRecord {
  id: string;
  repo_id: string;
  description: string;
  branch?: string | null;
  target_commit?: string | null;
  target_files: string[];
  overall_level: "low" | "moderate" | "elevated" | "high";
  score: number;
  score_formula: string;
  factors: Array<{ factor: string; label: string; score: number; weight: number; details: string }>;
  affected_components: string[];
  historical_bugs: Array<{ id: string; title: string; fix_commit: string; affected_files: string[] }>;
  related_invariants: Array<{ id: string; proposed_rule: string; confidence: number; supporting_files: string[] }>;
  recommended_tests: string[];
  evidence: string[];
  uncertainties: string[];
  confidence: number;
  created_at: string;
}

export interface GraphNodeData {
  id: string;
  type: string;
  label: string;
  repo_id: string;
  timestamp?: string | null;
  verification_status: string;
  properties: Record<string, any>;
}

export interface GraphEdgeData {
  id: string;
  source: string;
  target: string;
  type: string;
  repo_id: string;
  source_evidence: string;
  timestamp?: string | null;
  confidence: number;
  verification_status: string;
  epistemic_type: "observed" | "inferred_causal" | "experimentally_supported";
}

export interface GraphResponse {
  backend: string;
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
  stats: {
    returned_nodes: number;
    total_matching_nodes: number;
    returned_edges: number;
    truncated: boolean;
    node_type_counts: Record<string, number>;
    edge_type_counts: Record<string, number>;
  };
  available_node_types: string[];
  available_edge_types: string[];
}

export interface AgentInfo {
  id: string;
  name: string;
  role: string;
  description: string;
  inputs: string[];
  tools: string[];
  outputs: string[];
  connections: string[];
  status: string;
  last_run?: string | null;
  duration_ms?: number;
  summary?: string;
  evidence_count?: number;
}

export interface ReportRecord {
  id: string;
  repo_id: string;
  report_type: string;
  title: string;
  format_available: string[];
  markdown_content: string;
  status: string;
  created_at: string;
}

export interface OverviewResponse {
  metrics: {
    connected_repositories: number;
    commits_analyzed: number;
    engineering_decisions: number;
    historical_bugs: number;
    experiments_executed: number;
    outdated_decisions: number;
    hidden_invariants: number;
    verified_findings: number;
    total_verifications: number;
  };
  activity_timeline: Array<{ date: string; commits: number; bugfixes: number; decisions: number; insertions: number }>;
  knowledge_distribution: Array<{ name: string; count: number }>;
  decision_health_distribution: Record<string, number>;
  recent_experiments: ExperimentRecord[];
  recent_findings: Array<{
    id: string;
    type: string;
    title: string;
    repository: string;
    repo_id: string;
    evidence_count: number;
    confidence: number;
    verification_status: string;
    timestamp?: string;
  }>;
  agent_activity: Record<string, { status: string; summary: string; duration_ms: number; evidence_count: number; last_run?: string }>;
  repositories: Repository[];
}
