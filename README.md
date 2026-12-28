<div align="center">

<img src="assets/chronos-banner.svg" alt="CHRONOS temporal software intelligence" width="100%"/>

### Read the change. Trace the why. Test the what-if.

CHRONOS turns repository history into an evidence-linked map of how software evolved, then helps teams investigate changes in controlled experiments.

[![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Next.js](https://img.shields.io/badge/Next.js-111111?style=flat-square&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)](https://www.docker.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Neo4j](https://img.shields.io/badge/Neo4j-008CC1?style=flat-square&logo=neo4j&logoColor=white)](https://neo4j.com/)

[Explore](#inside-chronos) · [Run locally](#run-locally) · [Trust model](#evidence-first)

</div>

---

## Inside CHRONOS

| ◷ **Reconstruct** | ⌘ **Connect** | ⟳ **Experiment** | ⛨ **Verify** |
|---|---|---|---|
| Trace commits, diffs, symbols, tests, and dependencies. | Link code, decisions, bugs, and evidence across time. | Plan approval-gated code changes and inspect their impact. | Check claims against repository facts and show uncertainty. |

<div align="center">

`GIT HISTORY`　→　`EVIDENCE GRAPH`　→　`COUNTERFACTUAL`　→　`VERIFIED REPORT`

</div>

The workspace also includes decision-health signals, candidate invariants, change-risk analysis, and downloadable reports. A sample payments repository is seeded on first startup so the dashboard has data to explore.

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

CHRONOS separates observed repository facts from explanations, inferences, and experiment results. AI-assisted conclusions should remain traceable to their source evidence; test results describe only the tested code and environment.

## License

No license has been added yet. All rights remain with the project owner.

<div align="center">

<img src="assets/chronos-footer.svg" alt="Trace the past. Test the possible." width="100%"/>

</div>
