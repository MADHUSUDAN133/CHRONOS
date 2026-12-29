<div align="center">

<img src="assets/chronos-banner.svg" alt="CHRONOS temporal software intelligence" width="100%"/>

### Read the change. Trace the why. Test the what-if.

CHRONOS turns repository history into an evidence-linked map of how software evolved, then helps teams investigate changes in controlled experiments.

[Explore](#inside-chronos) · [Architecture](#architecture) · [Tech Stack](#tech-stack) · [Run locally](#run-locally) · [Trust model](#evidence-first)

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

## Tech Stack

<table>
  <tr>
    <td width="220"><b>Languages</b></td>
    <td>
      <img src="https://skillicons.dev/icons?i=py,ts,js,md&theme=dark" alt="Python, TypeScript, JavaScript, Markdown" height="44"/>
    </td>
  </tr>
  <tr>
    <td><b>Frontend</b></td>
    <td>
      <img src="https://skillicons.dev/icons?i=nextjs,react,tailwind,html,css&theme=dark" alt="Next.js, React, Tailwind CSS, HTML5, CSS3" height="44"/>
      <img src="assets/icons/reactflow.svg" alt="React Flow" height="44"/>
      <img src="assets/icons/recharts.svg" alt="Recharts" height="44"/>
    </td>
  </tr>
  <tr>
    <td><b>Backend &amp; AI</b></td>
    <td>
      <img src="https://skillicons.dev/icons?i=fastapi&theme=dark" alt="FastAPI" height="44"/>
      <img src="assets/icons/langgraph.svg" alt="LangGraph" height="44"/>
      <img src="assets/icons/pydantic.svg" alt="Pydantic" height="44"/>
      <img src="assets/icons/gemini.svg" alt="Gemini API" height="44"/>
      <img src="assets/icons/openai.svg" alt="OpenAI API" height="44"/>
      <img src="assets/icons/ollama.svg" alt="Ollama" height="44"/>
    </td>
  </tr>
  <tr>
    <td><b>Databases &amp; Search</b></td>
    <td>
      <img src="https://skillicons.dev/icons?i=postgres,sqlite&theme=dark" alt="PostgreSQL, SQLite" height="44"/>
      <img src="assets/icons/neo4j.svg" alt="Neo4j" height="44"/>
      <img src="assets/icons/qdrant.svg" alt="Qdrant" height="44"/>
      <img src="assets/icons/sqlalchemy.svg" alt="SQLAlchemy" height="44"/>
      <img src="assets/icons/alembic.svg" alt="Alembic" height="44"/>
    </td>
  </tr>
  <tr>
    <td><b>DevOps &amp; Testing</b></td>
    <td>
      <img src="https://skillicons.dev/icons?i=docker,git,github,pytest&theme=dark" alt="Docker, Git, GitHub, Pytest" height="44"/>
    </td>
  </tr>
</table>

| Layer | Technologies | Role in CHRONOS |
|---|---|---|
| **UI & Graphs** | Next.js 15 · React 19 · TypeScript · Tailwind CSS · React Flow · Recharts | Marketing site, 13-module workspace, interactive knowledge graph, split code diffs |
| **API & Agents** | FastAPI · Pydantic v2 · LangGraph · Gemini / OpenAI / Ollama (optional) | Versioned `/api/v1` REST API, 8-agent orchestration, deterministic fallback mode |
| **Data & Search** | PostgreSQL 16 · SQLAlchemy 2.x · Alembic · Neo4j 5 · Qdrant · SQLite | 20-table system of record, temporal knowledge graph, semantic evidence retrieval |
| **Analysis & Ops** | GitPython · GitHub REST API · ReportLab · Docker Compose · Pytest | Repo archaeology, isolated counterfactual sandboxes, PDF/Markdown reports, tests |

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
