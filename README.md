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

<table align="center">
  <tr>
    <td align="center" width="105">
      <img src="https://skillicons.dev/icons?i=py&theme=dark" width="46" height="46" alt="Python"/><br/>
      <sub><b>Python</b></sub>
    </td>
    <td align="center" width="105">
      <img src="https://skillicons.dev/icons?i=ts&theme=dark" width="46" height="46" alt="TypeScript"/><br/>
      <sub><b>TypeScript</b></sub>
    </td>
    <td align="center" width="105">
      <img src="https://skillicons.dev/icons?i=js&theme=dark" width="46" height="46" alt="JavaScript"/><br/>
      <sub><b>JavaScript</b></sub>
    </td>
    <td align="center" width="105">
      <img src="https://skillicons.dev/icons?i=md&theme=dark" width="46" height="46" alt="Markdown"/><br/>
      <sub><b>Markdown</b></sub>
    </td>
  </tr>
</table>

> ### Frontend

<table align="center">
  <tr>
    <td align="center" width="100">
      <img src="https://skillicons.dev/icons?i=nextjs&theme=dark" width="46" height="46" alt="Next.js"/><br/>
      <sub><b>Next.js 15</b></sub>
    </td>
    <td align="center" width="100">
      <img src="https://skillicons.dev/icons?i=react&theme=dark" width="46" height="46" alt="React"/><br/>
      <sub><b>React 19</b></sub>
    </td>
    <td align="center" width="100">
      <img src="https://skillicons.dev/icons?i=tailwind&theme=dark" width="46" height="46" alt="Tailwind CSS"/><br/>
      <sub><b>Tailwind CSS</b></sub>
    </td>
    <td align="center" width="100">
      <img src="https://skillicons.dev/icons?i=html&theme=dark" width="46" height="46" alt="HTML5"/><br/>
      <sub><b>HTML5</b></sub>
    </td>
    <td align="center" width="100">
      <img src="https://skillicons.dev/icons?i=css&theme=dark" width="46" height="46" alt="CSS3"/><br/>
      <sub><b>CSS3</b></sub>
    </td>
    <td align="center" width="100">
      <img src="assets/icons/reactflow.svg" width="46" height="46" alt="React Flow"/><br/>
      <sub><b>React Flow</b></sub>
    </td>
    <td align="center" width="100">
      <img src="assets/icons/recharts.svg" width="46" height="46" alt="Recharts"/><br/>
      <sub><b>Recharts</b></sub>
    </td>
  </tr>
</table>

> ### Backend & AI

<table align="center">
  <tr>
    <td align="center" width="108">
      <img src="https://skillicons.dev/icons?i=fastapi&theme=dark" width="46" height="46" alt="FastAPI"/><br/>
      <sub><b>FastAPI</b></sub>
    </td>
    <td align="center" width="108">
      <img src="assets/icons/langgraph.svg" width="46" height="46" alt="LangGraph"/><br/>
      <sub><b>LangGraph</b></sub>
    </td>
    <td align="center" width="108">
      <img src="assets/icons/pydantic.svg" width="46" height="46" alt="Pydantic"/><br/>
      <sub><b>Pydantic v2</b></sub>
    </td>
    <td align="center" width="108">
      <img src="assets/icons/gemini.svg" width="46" height="46" alt="Gemini API"/><br/>
      <sub><b>Gemini API</b></sub>
    </td>
    <td align="center" width="108">
      <img src="assets/icons/openai.svg" width="46" height="46" alt="OpenAI API"/><br/>
      <sub><b>OpenAI API</b></sub>
    </td>
    <td align="center" width="108">
      <img src="assets/icons/ollama.svg" width="46" height="46" alt="Ollama"/><br/>
      <sub><b>Ollama</b></sub>
    </td>
  </tr>
</table>

> ### Database & Retrieval

<table align="center">
  <tr>
    <td align="center" width="108">
      <img src="https://skillicons.dev/icons?i=postgres&theme=dark" width="46" height="46" alt="PostgreSQL"/><br/>
      <sub><b>PostgreSQL</b></sub>
    </td>
    <td align="center" width="108">
      <img src="assets/icons/neo4j.svg" width="46" height="46" alt="Neo4j"/><br/>
      <sub><b>Neo4j</b></sub>
    </td>
    <td align="center" width="108">
      <img src="assets/icons/qdrant.svg" width="46" height="46" alt="Qdrant"/><br/>
      <sub><b>Qdrant</b></sub>
    </td>
    <td align="center" width="108">
      <img src="assets/icons/sqlalchemy.svg" width="46" height="46" alt="SQLAlchemy"/><br/>
      <sub><b>SQLAlchemy</b></sub>
    </td>
    <td align="center" width="108">
      <img src="assets/icons/alembic.svg" width="46" height="46" alt="Alembic"/><br/>
      <sub><b>Alembic</b></sub>
    </td>
    <td align="center" width="108">
      <img src="https://skillicons.dev/icons?i=sqlite&theme=dark" width="46" height="46" alt="SQLite"/><br/>
      <sub><b>SQLite</b></sub>
    </td>
  </tr>
</table>

> ### DevOps & Tools

<table align="center">
  <tr>
    <td align="center" width="108">
      <img src="https://skillicons.dev/icons?i=docker&theme=dark" width="46" height="46" alt="Docker"/><br/>
      <sub><b>Docker</b></sub>
    </td>
    <td align="center" width="108">
      <img src="https://skillicons.dev/icons?i=git&theme=dark" width="46" height="46" alt="Git"/><br/>
      <sub><b>Git / GitPython</b></sub>
    </td>
    <td align="center" width="108">
      <img src="https://skillicons.dev/icons?i=github&theme=dark" width="46" height="46" alt="GitHub"/><br/>
      <sub><b>GitHub API</b></sub>
    </td>
    <td align="center" width="108">
      <img src="https://skillicons.dev/icons?i=pytest&theme=dark" width="46" height="46" alt="Pytest"/><br/>
      <sub><b>Pytest</b></sub>
    </td>
    <td align="center" width="108">
      <img src="https://skillicons.dev/icons?i=vscode&theme=dark" width="46" height="46" alt="VS Code"/><br/>
      <sub><b>VS Code</b></sub>
    </td>
  </tr>
</table>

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
