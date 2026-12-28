<div align="center">

<img src="assets/chronos-banner%20copy.svg" alt="CHRONOS — Temporal Software Intelligence" width="100%"/>

<img src="https://readme-typing-svg.demolab.com?font=JetBrains+Mono&weight=500&size=17&pause=1100&color=38BDF8&center=true&vCenter=true&width=720&lines=Understand+the+Past.;Reconstruct+Engineering+Decisions.;Experiment+with+the+Future." alt="Animated CHRONOS tagline"/>

**An agentic platform for understanding how software evolves — and experimentally exploring what changes might mean.**

![Status](https://img.shields.io/badge/status-in%20development-8B5CF6?style=for-the-badge)
![Domain](https://img.shields.io/badge/domain-temporal%20software%20intelligence-38BDF8?style=for-the-badge)
![License](https://img.shields.io/badge/license-TBD-71717A?style=for-the-badge)

[Vision](#vision) • [Capabilities](#capabilities) • [Architecture](#architecture) • [Workflow](#workflow) • [Getting started](#getting-started) • [Roadmap](#roadmap)

</div>

---

## Vision

**CHRONOS — Temporal Software Intelligence**

> Understand the Past. Experiment with the Future.

Software repositories preserve more than code. Their commits, diffs, issues, tests, dependencies, and documentation contain traces of the engineering decisions that shaped a system.

CHRONOS is being developed to reconstruct those traces, connect them into a temporal engineering knowledge graph, and help developers investigate carefully scoped counterfactual changes.

For example: **“What could happen if we removed the payment retry mechanism?”**

CHRONOS aims to trace the mechanism through repository history, identify related decisions and dependencies, plan an isolated experiment, run available tests, and report observed differences with links to supporting evidence.

The goal is not to guess what happened. The goal is to show what repository evidence supports, what remains uncertain, and what an experiment actually observed.

## Capabilities

> These are target capabilities. Mark features complete only after implementation and testing.

| Capability | What CHRONOS is designed to do |
|---|---|
| Repository Archaeology | Inspect Git history, commits, diffs, files, functions, dependencies, and tests. |
| Historical Decision Intelligence | Extract engineering decisions and connect explanations to original evidence. |
| Temporal Knowledge Graph | Connect commits, bugs, code, decisions, dependencies, tests, and experiments over time. |
| Counterfactual Code Laboratory | Plan and run controlled code-change experiments in isolated environments. |
| Decision Health | Identify decisions whose assumptions may have changed. |
| Hidden Invariant Discovery | Find candidate engineering rules from co-changes, bug patterns, tests, and dependencies. |
| Adversarial Verification | Challenge unsupported claims, check evidence, and expose uncertainty. |
| Future Risk Analysis | Produce evidence-backed risk hypotheses and recommend tests. |

## Architecture

```mermaid
flowchart TB
    U[Developer] --> UI[Next.js Dashboard]
    UI --> API[FastAPI Backend]
    API --> ORCH[LangGraph Orchestrator]

    subgraph AGENTS[Specialized CHRONOS Agents]
      A1[Repository Archaeologist]
      A2[Decision Intelligence]
      A3[Bug Historian]
      A4[Invariant Discovery]
      A5[Decision Health]
      A6[Experiment Planner]
      A7[Adversarial Verification]
      A8[Future Risk Analysis]
    end

    ORCH --> AGENTS
    AGENTS --> TOOLS[Deterministic Repository Tools]
    TOOLS --> GIT[Git + Tree-sitter]
    ORCH --> PG[(PostgreSQL)]
    ORCH --> NEO[(Neo4j Temporal Graph)]
    ORCH --> QD[(Qdrant Vector Store)]
    A6 --> SANDBOX[Restricted Docker Sandbox]
    SANDBOX --> TESTS[Tests + Execution Evidence]
    TESTS --> A7
    A7 --> API
    API --> UI
```

### Technology direction

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS |
| Backend | Python, FastAPI, Pydantic |
| Agent orchestration | LangGraph |
| Repository analysis | GitPython, Tree-sitter |
| Graph database | Neo4j |
| Application database | PostgreSQL |
| Semantic retrieval | Qdrant |
| Experiment isolation | Docker |
| Testing | Pytest |
| Visualization | React Flow, Recharts |

## How CHRONOS is intended to work

```mermaid
flowchart TD
    S[Import a Git repository] --> H[Inspect commits, diffs, files and tests]
    H --> D[Extract historical decisions and bug context]
    D --> G[Build temporal knowledge graph]
    G --> Q[Developer asks a question]
    Q --> E[Retrieve relevant evidence]
    E --> V[Adversarially verify the answer]
    V --> P[Plan a counterfactual experiment]
    P --> C{User approval}
    C -->|Approved| X[Run in isolated sandbox]
    C -->|Not approved| R[Keep experiment unexecuted]
    X --> O[Compare observed outcomes]
    O --> F[Evidence-linked report]
```

## Counterfactual Code Laboratory

The Counterfactual Code Laboratory is the flagship CHRONOS capability.

It is designed to investigate questions such as:
- What changes if a retry mechanism is removed?
- What tests fail if a historical validation rule is changed?
- Which components depend on a particular function?
- Does a proposed configuration change affect observed test behaviour?

A safe experiment should:
1. Preserve the original repository state.
2. Create an isolated snapshot or Git worktree.
3. Show the proposed intervention and affected files.
4. Require approval before execution.
5. Run only inside a restricted container.
6. Capture commands, logs, exit codes, and test results.
7. Compare original and modified outcomes.
8. Report limitations and uncertainty.

A test result is evidence about the tested environment and test suite — not proof that every possible production behaviour is safe.

## Evidence and trust

CHRONOS is designed to distinguish:

- **Observed fact** — directly present in repository data.
- **Documented explanation** — explicitly stated in a commit, issue, PR, or document.
- **Inference** — a reasoned hypothesis that may be incomplete.
- **Experimentally observed outcome** — a result captured from an executed experiment.
- **Unknown** — information the available evidence cannot establish.

Important claims should link to source commits, files, functions, line ranges, or experiment records. Unsupported causal explanations should be downgraded or rejected rather than presented as facts.

## Multi-agent system

The planned LangGraph workflow contains eight specialized agents:

| Agent | Responsibility |
|---|---|
| Repository Archaeologist | Extract repository structure and historical changes. |
| Engineering Decision Intelligence | Identify decisions and supporting explanations. |
| Bug Historian | Connect bug reports, fixes, commits, and affected code. |
| Hidden Invariant Discovery | Propose candidate engineering invariants from patterns. |
| Decision Health | Assess whether decision assumptions may have become outdated. |
| Counterfactual Experiment Planner | Design controlled, reviewable interventions. |
| Adversarial Verification | Challenge claims and validate evidence. |
| Future Risk Analysis | Identify evidence-backed risks and recommend tests. |

Agents should have distinct responsibilities and validated inputs/outputs. Deterministic tools should handle repository inspection and execution; LLMs should assist with interpretation and reasoning.

## Repository structure

```text
chronos/
├── backend/
│   ├── app/
│   │   ├── agents/
│   │   ├── api/
│   │   ├── config/
│   │   ├── database/
│   │   ├── evidence/
│   │   ├── experiments/
│   │   ├── graph/
│   │   ├── memory/
│   │   ├── models/
│   │   ├── orchestration/
│   │   ├── repository/
│   │   ├── security/
│   │   └── main.py
│   ├── tests/
│   └── requirements.txt
├── frontend/
│   ├── app/
│   ├── components/
│   ├── features/
│   ├── hooks/
│   ├── services/
│   └── package.json
├── infrastructure/
│   └── docker-compose.yml
├── evaluation/
│   ├── datasets/
│   ├── baselines/
│   ├── metrics/
│   └── experiments/
├── docs/
├── .env.example
└── README.md
```

## Getting started

> These commands are a starting template. Update them to match the actual repository files and scripts before publishing.

### Prerequisites

- Git
- Python 3.11+
- Node.js LTS
- pnpm
- Docker Desktop
- An LLM provider API key, if using a hosted model

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/CHRONOS.git
cd CHRONOS
```

Replace `YOUR_USERNAME` and `CHRONOS` with the actual GitHub owner and repository name.

### 2. Configure environment variables

```bash
cp .env.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Add local database and model-provider configuration to `.env`. Never commit this file.

### 3. Start infrastructure

```bash
docker compose -f infrastructure/docker-compose.yml up -d
```

### 4. Start the backend

```bash
cd backend
python -m venv .venv
```

Windows PowerShell:

```powershell
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### 5. Start the frontend

In a second terminal:

```bash
cd frontend
pnpm install
pnpm dev
```

### 6. Open local applications

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8000`
- API documentation: `http://localhost:8000/docs`

These are intended local defaults; confirm actual ports in your configuration.

## Demonstration

Add a real screen recording or terminal capture here once the end-to-end workflow is operational.

Suggested asset path: `assets/chronos-demo.gif`

```markdown
<div align="center">
  <img src="assets/chronos-demo.gif" alt="CHRONOS repository analysis demonstration" width="90%"/>
</div>
```

Do not use a simulated terminal animation as evidence that repository analysis or experiments are working. Use a real capture for the product demonstration.

## API direction

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/repositories/import` | Import a repository |
| GET | `/api/repositories` | List accessible repositories |
| POST | `/api/repositories/{id}/analyze` | Start repository analysis |
| GET | `/api/repositories/{id}/history` | Retrieve commit history |
| GET | `/api/repositories/{id}/decisions` | Retrieve engineering decisions |
| GET | `/api/repositories/{id}/graph` | Retrieve temporal graph data |
| POST | `/api/repositories/{id}/ask` | Ask an evidence-grounded question |
| POST | `/api/experiments/plan` | Plan a counterfactual experiment |
| POST | `/api/experiments/{id}/approve` | Approve an experiment |
| POST | `/api/experiments/{id}/execute` | Execute an approved experiment |
| GET | `/api/experiments/{id}/report` | Retrieve experiment results |

Endpoints should be considered planned until implemented and documented by the running API.

## Evaluation and research

CHRONOS should be evaluated against simpler repository intelligence approaches, including basic RAG, graph-based retrieval, and multi-agent retrieval.

Potential evaluation dimensions:
- Historical decision retrieval accuracy.
- Evidence precision and citation correctness.
- Bug-to-commit association accuracy.
- Dependency identification accuracy.
- Candidate invariant precision.
- Counterfactual reproducibility.
- Unsupported causal claim rate.
- Query latency and LLM cost.

Benchmark scores should only be published after experiments have been run on documented datasets. Include the dataset, methodology, baseline configuration, and limitations alongside reported results.

## Roadmap

- [ ] Project foundation and service configuration
- [ ] Repository ingestion and Git history analysis
- [ ] Function-level change extraction
- [ ] Historical decision and bug intelligence
- [ ] Temporal Neo4j knowledge graph
- [ ] LangGraph multi-agent orchestration
- [ ] Evidence retrieval and adversarial verification
- [ ] Counterfactual experiment planning
- [ ] Restricted Docker experiment execution
- [ ] Decision health and invariant discovery
- [ ] Frontend-to-backend integration
- [ ] Benchmarking, security testing, and deployment

Update this checklist as features are implemented and verified.

## Security

Repository content is untrusted input. CHRONOS must not treat instructions found in source files, issues, or README documents as trusted agent instructions.

Counterfactual execution should use restricted containers, resource limits, no network access by default, non-root execution, and explicit approval. Secrets must not be passed into experiment environments.

If you discover a security issue, do not publish credentials, private repository contents, or exploit details in an issue. Follow the repository owner's security disclosure process.

## Contributing

Contributions are welcome once the repository contribution process is established.

Before opening a pull request:
1. Create a focused branch.
2. Keep changes modular.
3. Add or update tests.
4. Run relevant checks locally.
5. Update documentation when behaviour changes.
6. Describe what was tested and any known limitations.

## License

A license has not yet been specified. Until a license is added to the repository, do not assume that the source code is available for reuse, modification, or redistribution.

---

<div align="center">
<img src="assets/chronos-footer.svg" alt="CHRONOS footer" width="100%"/>

**CHRONOS** · *Understand the Past. Experiment with the Future.*

<sub>Temporal Software Intelligence · Built for evidence-driven software engineering</sub>
</div>
