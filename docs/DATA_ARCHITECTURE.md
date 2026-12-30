# CHRONOS Data Architecture & Authority Matrix

## Authoritative Database Boundaries

| Data Store | Authoritative Role | Data Stored | Local Dev Fallback |
| --- | --- | --- | --- |
| **PostgreSQL 16** | System of Record | `users`, `repositories`, `repository_access`, `repository_analysis_jobs`, `commits`, `function_symbols`, `decisions`, `bugs`, `invariants`, `decision_health`, `verifications`, `evidence_records`, `experiments`, `experiment_runs`, `experiment_results`, `risk_assessments`, `agent_runs`, `agent_executions`, `reports`, `audit_logs` | SQLite (`backend/data/chronos.db`) |
| **Neo4j 5.24** | Temporal Graph Topology | 14 node types (`Repository`, `Commit`, `File`, `Function`, `Class`, `Bug`, `Issue`, `PullRequest`, `Decision`, `Dependency`, `Test`, `Invariant`, `Evidence`, `Experiment`) and 12 epistemic relationships (`epistemic_type`: `observed` \| `inferred_causal` \| `experimentally_supported`) | Persistent local JSON graph (`backend/data/knowledge_graph.json`) |
| **Qdrant 1.12** | Semantic Evidence Index | Dense embeddings & payload metadata for commits, ADRs/docs, decisions, bugs, and invariants | Persistent local TF-IDF cosine index (`backend/data/evidence_index.json`) |

## Schema Migrations (Alembic)

```powershell
cd backend
alembic upgrade head
```

Set `DATABASE_URL` in `.env` (PostgreSQL or SQLite) before running Alembic. Initial revision: `0001_initial_schema`.

## Backup & Recovery

### PostgreSQL
```bash
# Backup
docker exec chronos-postgres pg_dump -U chronos chronos > chronos_backup.sql
# Restore
cat chronos_backup.sql | docker exec -i chronos-postgres psql -U chronos chronos
```

### Neo4j
```bash
docker exec chronos-neo4j neo4j-admin database dump neo4j --to-path=/backups
```

### Qdrant
```bash
curl -X POST "http://localhost:6333/collections/chronos_evidence/snapshots"
```

### Repository Deletion Cascade
Calling `DELETE /api/repositories/{repo_id}` clears all child rows via SQLAlchemy `ON DELETE CASCADE`, removes the repository subgraph from Neo4j / local graph store, and purges indexed points from Qdrant / local vector store.
