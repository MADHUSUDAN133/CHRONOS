# CHRONOS — Temporal Software Intelligence

**Executable Causal History and Observation** — an evidence-grounded Agentic AI platform for software historical intelligence, temporal knowledge graphs, counterfactual code experiments, decision health monitoring, hidden invariant discovery, and adversarial verification.

## Quick Start (Local Development)

### 1. Backend (FastAPI)

```powershell
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

- Automatically creates `backend/data/chronos.db` (SQLite local dev fallback when PostgreSQL is unset).
- Automatically initializes persistent local graph (`knowledge_graph.json`) and TF-IDF evidence index (`evidence_index.json`) fallbacks when Neo4j / Qdrant are unset.
- On first startup, bootstraps a **real local multi-commit Git repository** (`chronos-payments-demo`, explicitly flagged `is_sample: true`) so every dashboard view, diff viewer, graph query, invariant audit, and counterfactual diff works immediately.

### 2. Frontend (Next.js App Router)

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000** for the marketing site and **http://localhost:3000/app** for the CHRONOS intelligence workspace.

### 3. Full Stack with Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

Starts PostgreSQL 16, Neo4j 5.24, Qdrant 1.12, the FastAPI backend (`:8000`), and the Next.js frontend (`:3000`).

## Architecture Overview

| Module | Location | Responsibility |
| --- | --- | --- |
| M1 · Repository Archaeology | `backend/app/engines/archaeology.py` | GitPython + AST/symbol extraction, diffs, deps, imports, secret exclusion |
| M2 · Decision Intelligence | `backend/app/engines/decisions.py` | Structured decision records with explicit provenance & bug lineage |
| M3 · Temporal Knowledge Graph | `backend/app/services/graph.py` | Neo4j Cypher schema + persistent local fallback, 14 node types, 12 epistemic edge types |
| M4 · Counterfactual Lab | `backend/app/engines/counterfactual.py` | Approval-gated isolated copies, split diffs, Docker sandbox test execution (no host exec) |
| M5 · Decision Health | `backend/app/engines/health.py` | Transparent weighted health formula (never penalizes age alone) |
| M6 · Hidden Invariants | `backend/app/engines/invariants.py` | Co-change analysis with explicit counterexample audit |
| M7 · Verification & Risk | `backend/app/engines/verification.py`, `risk.py` | Deterministic SHA/AST claim auditing & factor-based change risk index |
| Multi-Agent Orchestrator | `backend/app/agents/orchestrator.py` | 8 specialized agents coordinated via LangGraph `StateGraph` (with deterministic fallback) |
| Reports Generator | `backend/app/engines/reports.py` | Real downloadable Markdown & ReportLab PDF reports |

## Security & Honesty Guarantees

- **Never executes arbitrary repository code directly on the host.** Counterfactual tests run inside `--network none` Docker containers with CPU, memory, and timeout caps. When Docker is unavailable, CHRONOS performs isolated diff + static call-site analysis and explicitly reports why dynamic tests were skipped.
- **Secret exclusion:** `.env`, `*.pem`, `*.key`, `id_rsa`, `credentials.json`, and generated directories are excluded from ingestion and common token patterns are redacted.
- **No fabricated claims:** Every edge carries an `epistemic_type` (`observed`, `inferred_causal`, or `experimentally_supported`). Unsupported claims have confidence downgraded by the Adversarial Verification Agent.
- **No fake benchmarks or stats:** All dashboard KPIs, charts, diffs, and reports come directly from the FastAPI backend.

## Testing

```powershell
cd backend
python -m pytest -q
```
