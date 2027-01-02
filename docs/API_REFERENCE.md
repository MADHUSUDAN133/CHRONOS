# CHRONOS API Reference

All routes are mounted under both `/api` (frontend default) and `/api/v1` (explicitly versioned contract). Interactive OpenAPI docs are available at `/docs`.

## Error Envelope

HTTP exceptions, request validation failures (`422`), and unhandled errors (`500`) return a consistent JSON structure with a correlation `request_id`:

```json
{
  "detail": "Repository not found.",
  "error": {
    "code": "HTTP_404",
    "message": "Repository not found.",
    "request_id": "req_..."
  }
}
```

Standard codes: `HTTP_<status>`, `VALIDATION_ERROR` (`422`), `INTERNAL_ERROR` (`500`).

---

## Service Info & Health

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/` | Root service metadata (`name`, `version`, `docs`, `api`, `api_v1`). |
| `GET` | `/api/health` | Service status, Docker sandbox availability, active graph/vector/LLM backends. |
| `GET` | `/api/health/live` | Liveness probe (`status: "alive"`). |
| `GET` | `/api/health/ready` | Readiness probe checking database (`SELECT 1`), graph, vector store, and Docker sandbox. |
| `GET` | `/api/overview` | Aggregated metrics, commit activity timeline, knowledge distribution, decision health breakdown, recent experiments/findings, and agent activity. Optional `?repo_id=`. |

---

## Repositories

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/repositories` | List connected repositories ordered by creation date. |
| `POST` | `/api/repositories` | Ingest a `github`, `sample`, or `local` repository and run the analysis pipeline. |
| `POST` | `/api/repositories/import` | Contracted import endpoint returning `repository_id`, `import_status`, `analysis_job_id`, `repository`, and `analysis` (writes an audit log entry). |
| `GET` | `/api/repositories/{repo_id}` | Full repository detail with commits, extracted symbols/functions, decisions, bugs, and experiments. |
| `POST` | `/api/repositories/{repo_id}/analyze` | Re-run repository analysis pipeline. |
| `DELETE` | `/api/repositories/{repo_id}` | Delete repository and cascade-clear graph nodes and vector index entries. |
| `GET` | `/api/repositories/{repository_id}/history` | Commit history for a repository (`?limit=1..500`, default `100`). |
| `GET` | `/api/repositories/{repository_id}/decisions` | Extracted engineering decisions for a repository. |
| `GET` | `/api/repositories/{repository_id}/bugs` | Historical bugs and fix commits for a repository. |
| `GET` | `/api/repositories/{repository_id}/invariants` | Candidate hidden invariants ordered by confidence. |
| `GET` | `/api/repositories/{repository_id}/graph` | Temporal knowledge graph subgraph for a repository (`?max_nodes=10..500`). |
| `POST` | `/api/repositories/{repository_id}/ask` | Grounded Q&A over a repository's semantic evidence index. |
| `GET` | `/api/repositories/{repository_id}/decision-health` | Decision health records and summary for a repository. |
| `GET` | `/api/repositories/{repository_id}/risks` | Risk assessments for a repository. |
| `GET` | `/api/repositories/{repository_id}/verification` | Adversarial verification records and summary for a repository. |
| `GET` | `/api/repositories/{repository_id}/evidence` | Persisted `evidence_records` rows (up to 200 most recent). |

---

## Historical Memory & Knowledge Graph

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/memory` | List decisions and bugs (`?repo_id=`, `?provenance=`, `?category=decisions\|bugs`). |
| `POST` | `/api/memory/query` | Semantic search over indexed commits, decisions, bugs, and invariants. |
| `GET` | `/api/graph` | Query temporal graph (`?repo_id=`, `?search=`, `?node_types=`, `?edge_types=`, `?start_date=`, `?end_date=`, `?focus_node_id=`, `?max_nodes=10..500`). |
| `POST` | `/api/graph/query` | Structured graph query using JSON body (`GraphQueryRequest`). |

---

## Counterfactual Experiments

Execution enforces a two-step human approval gate: calling `/execute` before `/approve` returns HTTP `409`.

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/experiments` | List experiments (`?repo_id=`). |
| `GET` | `/api/experiments/{exp_id}` | Get full experiment details, diff, results, and timeline. |
| `POST` | `/api/experiments/plan` | Create an experiment plan in `awaiting_approval` state. |
| `POST` | `/api/experiments/{exp_id}/approve` | Record explicit approval or rejection (`approved`, `approved_by`, optional `notes`). Writes an audit log entry. |
| `POST` | `/api/experiments/{exp_id}/execute` | Execute an approved experiment (`409` if unapproved/rejected). Records `experiment_runs`, `experiment_results`, audit log, and graph node/edge. |
| `GET` | `/api/experiments/{exp_id}/report` | Retrieve structured experiment report with run history. |

---

## Intelligence Modules

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/decision-health` | List decision health scores and status counts (`?repo_id=`). |
| `GET` | `/api/invariants` | List hidden invariants ordered by confidence (`?repo_id=`). |
| `PATCH` | `/api/invariants/{inv_id}/review` | Update `review_state` query param (`candidate`, `under_review`, `accepted`, `dismissed`). |
| `GET` | `/api/verification` | List adversarial verification outcomes (`?repo_id=`, `?status=`). |
| `GET` | `/api/risks` | List change risk assessments (`?repo_id=`). |
| `POST` | `/api/risks/analyze` | Score change risk for target files/diff against historical bugs and invariants. |

---

## Agents, Reports, Jobs, Audit Logs & Settings

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/agents` | Agent registry, latest states, orchestrator mode, and recent 10 runs. |
| `GET` | `/api/reports` | List generated reports (`?repo_id=`). |
| `POST` | `/api/reports/generate` | Generate a Markdown (and PDF when available) report. |
| `GET` | `/api/reports/{report_id}/download` | Download report (`?fmt=markdown\|pdf`). |
| `GET` | `/api/jobs/{job_id}` | Get analysis job status, progress percentage, summary, and timestamps. |
| `GET` | `/api/audit-logs` | List audit log entries (`?repo_id=`, `?limit=1..500`). |
| `GET` | `/api/settings/status` | Workspace settings, LLM provider status, GitHub mode, sandbox security config, and database backends. |
| `PATCH` | `/api/settings` | Update workspace name, default LLM provider, and counterfactual sandbox limits. |
