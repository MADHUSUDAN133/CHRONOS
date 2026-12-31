import type {
  AgentInfo,
  BugRecord,
  CommitRecord,
  DecisionHealthRecord,
  DecisionRecord,
  ExperimentRecord,
  FunctionSymbol,
  GraphResponse,
  InvariantRecord,
  OverviewResponse,
  ReportRecord,
  Repository,
  RiskRecord,
  VerificationRecord,
} from "@/types/chronos";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      detail = err.detail || detail;
    } catch {
      // ignore json parse error
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const chronosApi = {
  health: () => apiFetch<{ status: string; docker_sandbox_available: boolean; graph_backend: string; llm_provider: string }>("/health"),

  overview: (repoId?: string) =>
    apiFetch<OverviewResponse>(repoId ? `/overview?repo_id=${encodeURIComponent(repoId)}` : "/overview"),

  listRepositories: () => apiFetch<Repository[]>("/repositories"),

  addRepository: (payload: {
    name?: string;
    source_type: "github" | "local" | "sample";
    source_url?: string;
    local_path?: string;
    branch?: string;
    max_commits?: number;
  }) => apiFetch<{ repository: Repository; analysis: Record<string, any> }>("/repositories", {
    method: "POST",
    body: JSON.stringify(payload),
  }),

  getRepositoryDetail: (repoId: string) =>
    apiFetch<{
      repository: Repository;
      commits: CommitRecord[];
      functions: FunctionSymbol[];
      decisions: DecisionRecord[];
      bugs: BugRecord[];
      experiments: ExperimentRecord[];
    }>(`/repositories/${encodeURIComponent(repoId)}`),

  reanalyzeRepository: (repoId: string) =>
    apiFetch<{ repository: Repository; analysis: Record<string, any> }>(`/repositories/${encodeURIComponent(repoId)}/analyze`, {
      method: "POST",
    }),

  deleteRepository: (repoId: string) =>
    apiFetch<{ deleted: boolean }>(`/repositories/${encodeURIComponent(repoId)}`, {
      method: "DELETE",
    }),

  listMemory: (params?: { repoId?: string; provenance?: string; category?: string }) => {
    const sp = new URLSearchParams();
    if (params?.repoId) sp.set("repo_id", params.repoId);
    if (params?.provenance) sp.set("provenance", params.provenance);
    if (params?.category) sp.set("category", params.category);
    const qs = sp.toString();
    return apiFetch<{ decisions: DecisionRecord[]; bugs: BugRecord[] }>(`/memory${qs ? `?${qs}` : ""}`);
  },

  queryMemory: (payload: { repo_id?: string; query: string; category?: string; limit?: number }) =>
    apiFetch<{
      query: string;
      answer: string;
      grounding_status: string;
      evidence_hits: Array<{ id: string; repo_id: string; category: string; title: string; text: string; score: number; metadata: Record<string, any> }>;
    }>("/memory/query", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getGraph: (params?: {
    repo_id?: string;
    search?: string;
    node_types?: string[];
    edge_types?: string[];
    start_date?: string;
    end_date?: string;
    focus_node_id?: string;
    max_nodes?: number;
  }) => {
    const sp = new URLSearchParams();
    if (params?.repo_id) sp.set("repo_id", params.repo_id);
    if (params?.search) sp.set("search", params.search);
    if (params?.node_types?.length) sp.set("node_types", params.node_types.join(","));
    if (params?.edge_types?.length) sp.set("edge_types", params.edge_types.join(","));
    if (params?.start_date) sp.set("start_date", params.start_date);
    if (params?.end_date) sp.set("end_date", params.end_date);
    if (params?.focus_node_id) sp.set("focus_node_id", params.focus_node_id);
    if (params?.max_nodes) sp.set("max_nodes", String(params.max_nodes));
    const qs = sp.toString();
    return apiFetch<GraphResponse>(`/graph${qs ? `?${qs}` : ""}`);
  },

  listExperiments: (repoId?: string) =>
    apiFetch<ExperimentRecord[]>(repoId ? `/experiments?repo_id=${encodeURIComponent(repoId)}` : "/experiments"),

  getExperiment: (expId: string) => apiFetch<ExperimentRecord>(`/experiments/${encodeURIComponent(expId)}`),

  planExperiment: (payload: {
    repo_id: string;
    title?: string;
    branch?: string;
    target_commit?: string;
    target_file?: string;
    target_function?: string;
    experiment_type: string;
    description: string;
    custom_patch?: string;
  }) =>
    apiFetch<ExperimentRecord>("/experiments/plan", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  approveExperiment: async (expId: string, approved = true, approvedBy = "developer") => {
    const approvedRes = await apiFetch<ExperimentRecord>(`/experiments/${encodeURIComponent(expId)}/approve`, {
      method: "POST",
      body: JSON.stringify({ approved, approved_by: approvedBy }),
    });
    if (!approved) return approvedRes;
    return apiFetch<ExperimentRecord>(`/experiments/${encodeURIComponent(expId)}/execute`, {
      method: "POST",
    });
  },

  listDecisionHealth: (repoId?: string) =>
    apiFetch<{ summary: Record<string, number>; items: DecisionHealthRecord[] }>(
      repoId ? `/decision-health?repo_id=${encodeURIComponent(repoId)}` : "/decision-health"
    ),

  listInvariants: (repoId?: string) =>
    apiFetch<InvariantRecord[]>(repoId ? `/invariants?repo_id=${encodeURIComponent(repoId)}` : "/invariants"),

  updateInvariantReview: (invId: string, reviewState: string) =>
    apiFetch<InvariantRecord>(`/invariants/${encodeURIComponent(invId)}/review?review_state=${encodeURIComponent(reviewState)}`, {
      method: "PATCH",
    }),

  listVerifications: (params?: { repoId?: string; status?: string }) => {
    const sp = new URLSearchParams();
    if (params?.repoId) sp.set("repo_id", params.repoId);
    if (params?.status) sp.set("status", params.status);
    const qs = sp.toString();
    return apiFetch<{ summary: Record<string, number>; items: VerificationRecord[] }>(`/verification${qs ? `?${qs}` : ""}`);
  },

  listRisks: (repoId?: string) =>
    apiFetch<RiskRecord[]>(repoId ? `/risks?repo_id=${encodeURIComponent(repoId)}` : "/risks"),

  analyzeRisk: (payload: {
    repo_id: string;
    branch?: string;
    target_commit?: string;
    target_files: string[];
    proposed_diff?: string;
    description: string;
  }) =>
    apiFetch<RiskRecord>("/risks/analyze", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getAgents: () =>
    apiFetch<{
      orchestrator_mode: string;
      agents: AgentInfo[];
      runs: Array<{
        id: string;
        repo_id: string | null;
        workflow_type: string;
        status: string;
        orchestrator_mode: string;
        steps: Array<{
          step_id: string;
          agent_name: string;
          status: string;
          message: string;
          tool_name?: string;
          duration_ms?: number | null;
          evidence_count: number;
          timestamp: string;
        }>;
        started_at: string;
        completed_at?: string | null;
      }>;
    }>("/agents"),

  listReports: (repoId?: string) =>
    apiFetch<ReportRecord[]>(repoId ? `/reports?repo_id=${encodeURIComponent(repoId)}` : "/reports"),

  generateReport: (payload: {
    repo_id: string;
    report_type: string;
    experiment_id?: string;
    risk_id?: string;
    title?: string;
  }) =>
    apiFetch<ReportRecord>("/reports/generate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  reportDownloadUrl: (reportId: string, fmt: "markdown" | "pdf") =>
    `${API_BASE}/reports/${encodeURIComponent(reportId)}/download?fmt=${fmt}`,

  getSettingsStatus: () => apiFetch<Record<string, any>>("/settings/status"),

  updateSettings: (payload: Record<string, any>) =>
    apiFetch<Record<string, any>>("/settings", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
};
