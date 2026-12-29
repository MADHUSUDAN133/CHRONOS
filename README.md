<div align="center">

<img src="assets/chronos-banner.svg" alt="CHRONOS temporal software intelligence" width="100%"/>

### Read the change. Trace the why. Test the what-if.

CHRONOS turns repository history into an evidence-linked map of how software evolved, then helps teams investigate changes in controlled experiments.

[Explore](#inside-chronos) · [Tech Stack](#tech-stack) · [Run locally](#run-locally) · [Trust model](#evidence-first)

</div>

---

## Inside CHRONOS

<img src="assets/chronos-capabilities.svg" alt="CHRONOS feature table: reconstruct repository history, connect evidence, run controlled experiments, and verify findings." width="100%"/>

The workspace also includes **decision-health signals**, **candidate hidden invariants**, **future change-risk analysis**, **adversarial claim verification**, and **downloadable Markdown/PDF reports**. A real multi-commit sample payments repository (`chronos-payments-demo`) is seeded on first startup so every view has genuine Git history to explore immediately.

---

## Tech Stack

### Frontend & Visualization
![Next.js](https://img.shields.io/badge/Next.js_15-09090B?style=for-the-badge&logo=next.js&logoColor=white)
![React](https://img.shields.io/badge/React_19-16161B?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![React Flow](https://img.shields.io/badge/React_Flow-8B5CF6?style=for-the-badge&logo=react&logoColor=white)
![Recharts](https://img.shields.io/badge/Recharts-38BDF8?style=for-the-badge&logo=chartdotjs&logoColor=white)
![Framer Motion](https://img.shields.io/badge/Framer_Motion-111114?style=for-the-badge&logo=framer&logoColor=white)
![Lucide](https://img.shields.io/badge/Lucide_Icons-F56565?style=for-the-badge&logo=lucide&logoColor=white)

### Backend, API & Multi-Agent AI
![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Pydantic](https://img.shields.io/badge/Pydantic_v2-E92063?style=for-the-badge&logo=pydantic&logoColor=white)
![LangGraph](https://img.shields.io/badge/LangGraph-1C3C3C?style=for-the-badge&logo=langchain&logoColor=white)
![Google Gemini](https://img.shields.io/badge/Gemini_API-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white)
![OpenAI](https://img.shields.io/badge/OpenAI_API-111114?style=for-the-badge&logo=openai&logoColor=white)
![Ollama](https://img.shields.io/badge/Ollama-27272A?style=for-the-badge&logo=ollama&logoColor=white)

### Databases, Migrations & Retrieval
![PostgreSQL](https://img.shields.io/badge/PostgreSQL_16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![SQLAlchemy](https://img.shields.io/badge/SQLAlchemy_2.x-D71F00?style=for-the-badge&logo=sqlalchemy&logoColor=white)
![Alembic](https://img.shields.io/badge/Alembic-16161B?style=for-the-badge&logo=python&logoColor=F59E0B)
![Neo4j](https://img.shields.io/badge/Neo4j_5-008CC1?style=for-the-badge&logo=neo4j&logoColor=white)
![Qdrant](https://img.shields.io/badge/Qdrant-DC244C?style=for-the-badge&logo=qdrant&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite_(Dev_Fallback)-003B57?style=for-the-badge&logo=sqlite&logoColor=white)

### Repository Analysis, Infrastructure & Testing
![Git](https://img.shields.io/badge/Git_%2F_GitPython-F05032?style=for-the-badge&logo=git&logoColor=white)
![GitHub API](https://img.shields.io/badge/GitHub_REST_API-181717?style=for-the-badge&logo=github&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Docker Compose](https://img.shields.io/badge/Docker_Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Pytest](https://img.shields.io/badge/Pytest-0A9EDC?style=for-the-badge&logo=pytest&logoColor=white)
![HTTPX](https://img.shields.io/badge/HTTPX-16161B?style=for-the-badge&logo=fastapi&logoColor=38BDF8)

| Layer | Technologies | Role in CHRONOS |
|---|---|---|
| **UI & Graphs** | Next.js 15 · React 19 · TypeScript · Tailwind CSS · React Flow · Recharts · Framer Motion | Marketing site, 13-module workspace, interactive knowledge graph, split code diffs |
| **API & Agents** | FastAPI · Pydantic v2 · LangGraph · Gemini / OpenAI / Ollama (optional) | Versioned `/api/v1` REST API, 8-agent orchestration, deterministic fallback mode |
| **Data & Search** | PostgreSQL 16 · SQLAlchemy 2.x · Alembic · Neo4j 5 · Qdrant | 20-table system of record, temporal knowledge graph, semantic evidence retrieval |
| **Analysis & Ops** | GitPython · GitHub API · ReportLab · Docker Compose · Pytest | Repo archaeology, isolated counterfactual sandboxes, PDF/Markdown reports, tests |

---

## Run locally

**Requirements:** Docker Desktop with Docker Compose.

```bash
git clone https://github.com/MADHUSUDAN133/CHRONOS.git
cd CHRONOS
docker compose up --build
```

| Open | Address |
|---|---|
| CHRONOS workspace | [localhost:3000](http://localhost:3000) |
| API reference | [localhost:8000/docs](http://localhost:8000/docs) |

Stop the services with `Ctrl+C`. The default Compose configuration starts the frontend, API, PostgreSQL, Neo4j, and Qdrant.

## Evidence first

CHRONOS separates observed repository facts from explanations, inferences, and experiment results. AI-assisted conclusions remain traceable to their source evidence; counterfactual tests enforce explicit approval before execution, run in isolated sandboxes without exposing host secrets, and report limitations honestly when tests cannot run.

## License

No license has been added yet. All rights remain with the project owner.

<div align="center">

<img src="assets/chronos-footer.svg" alt="Trace the past. Test the possible." width="100%"/>

</div>
