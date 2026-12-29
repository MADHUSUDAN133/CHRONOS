<div align="center">

<img src="assets/chronos-banner.svg" alt="CHRONOS temporal software intelligence" width="100%"/>

### Read the change. Trace the why. Test the what-if.

CHRONOS turns repository history into an evidence-linked map of how software evolved, then helps teams investigate changes in controlled experiments.

[Explore](#inside-chronos) · [Architecture](#architecture) · [Tech Stack](#languages--tools) · [Breakdown](#codebase-breakdown) · [Run locally](#run-locally)

</div>

---

## Inside CHRONOS

<img src="assets/chronos-capabilities.svg" alt="CHRONOS feature table: reconstruct repository history, connect evidence, run controlled experiments, and verify findings." width="100%"/>

The workspace also includes **decision-health signals**, **candidate hidden invariants**, **future change-risk analysis**, **adversarial claim verification**, and **downloadable Markdown/PDF reports**. A real multi-commit sample payments repository (`chronos-payments-demo`) is seeded on first startup so every view has genuine Git history to explore immediately.

---

## Architecture

<img src="assets/chronos-architecture.jpg" alt="CHRONOS Temporal Software Intelligence System Architecture" width="100%"/>

CHRONOS separates deterministic repository archaeology and isolated experimentation from optional LLM reasoning. Every claim produced by the 8-agent **LangGraph** orchestrator is linked to verifiable source evidence across **PostgreSQL**, **Neo4j**, and **Qdrant** (with automatic local fallbacks for zero-setup development).

---

## Languages & Tools

> ### Programming Languages

<div align="center">
  <img src="https://skillicons.dev/icons?i=py,ts,js,md&theme=dark" height="64" alt="Python, TypeScript, JavaScript, Markdown"/>
</div>

> ### Frontend

<div align="center">
  <img src="https://skillicons.dev/icons?i=nextjs,react,tailwind,html,css&theme=dark" height="64" alt="Next.js, React, Tailwind CSS, HTML5, CSS3"/>
  &nbsp;
  <img src="assets/icons/reactflow.svg" width="64" height="64" alt="React Flow"/>
  &nbsp;
  <img src="assets/icons/recharts.svg" width="64" height="64" alt="Recharts"/>
</div>

> ### Backend & AI

<div align="center">
  <img src="https://skillicons.dev/icons?i=fastapi&theme=dark" height="64" alt="FastAPI"/>
  &nbsp;
  <img src="assets/icons/langgraph.svg" width="64" height="64" alt="LangGraph"/>
  &nbsp;
  <img src="assets/icons/pydantic.svg" width="64" height="64" alt="Pydantic"/>
  &nbsp;
  <img src="assets/icons/gemini.svg" width="64" height="64" alt="Gemini API"/>
  &nbsp;
  <img src="assets/icons/openai.svg" width="64" height="64" alt="OpenAI API"/>
  &nbsp;
  <img src="assets/icons/ollama.svg" width="64" height="64" alt="Ollama"/>
</div>

> ### Database & Retrieval

<div align="center">
  <img src="https://skillicons.dev/icons?i=postgres,sqlite&theme=dark" height="64" alt="PostgreSQL, SQLite"/>
  &nbsp;
  <img src="assets/icons/neo4j.svg" width="64" height="64" alt="Neo4j"/>
  &nbsp;
  <img src="assets/icons/qdrant.svg" width="64" height="64" alt="Qdrant"/>
  &nbsp;
  <img src="assets/icons/sqlalchemy.svg" width="64" height="64" alt="SQLAlchemy"/>
  &nbsp;
  <img src="assets/icons/alembic.svg" width="64" height="64" alt="Alembic"/>
</div>

> ### DevOps & Tools

<div align="center">
  <img src="https://skillicons.dev/icons?i=docker,git,github,pytest,vscode&theme=dark" height="64" alt="Docker, Git, GitHub, Pytest, VS Code"/>
</div>

---

## Codebase Breakdown

<img src="assets/chronos-tech-usage.svg" alt="CHRONOS Codebase Language Percentage Breakdown" width="100%"/>

<sub><i>Measured directly from repository source files (650.6 KB total; excludes <code>node_modules/</code>, <code>.next/</code>, <code>.git/</code>, <code>data/</code>, and lockfiles).</i></sub>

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

<br/>

<div align="center">

<img src="assets/chronos-footer-banner.jpg" alt="Thank you for exploring CHRONOS — Temporal Software Intelligence" width="100%"/>

</div>
