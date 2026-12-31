from __future__ import annotations

import sys
from pathlib import Path

from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.main import app  # noqa: E402
from app.utils.security import is_sensitive_path, redact_secrets, validate_github_url  # noqa: E402


def test_secret_path_exclusion():
    assert is_sensitive_path(".env") is True
    assert is_sensitive_path("config/.env.production") is True
    assert is_sensitive_path("keys/id_rsa") is True
    assert is_sensitive_path("certs/server.pem") is True
    assert is_sensitive_path("node_modules/react/index.js") is True
    assert is_sensitive_path("payment_service.py") is False


def test_github_url_validation():
    clone_url, owner, repo = validate_github_url("https://github.com/fastapi/fastapi")
    assert clone_url == "https://github.com/fastapi/fastapi.git"
    assert owner == "fastapi"
    assert repo == "fastapi"


def test_secret_redaction():
    raw = "OPENAI_API_KEY=sk-1234567890abcdefghijklmnop"
    cleaned = redact_secrets(raw)
    assert "sk-1234567890" not in cleaned


def test_api_end_to_end():
    with TestClient(app) as client:
        r = client.get("/api/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"

        ov = client.get("/api/overview")
        assert ov.status_code == 200
        metrics = ov.json()["metrics"]
        assert metrics["connected_repositories"] >= 1
        assert metrics["commits_analyzed"] >= 5

        repos = client.get("/api/repositories").json()
        assert len(repos) >= 1
        rid = repos[0]["id"]

        graph = client.get(f"/api/graph?repo_id={rid}").json()
        assert len(graph["nodes"]) >= 5
        assert len(graph["edges"]) >= 5

        # Memory query
        mq = client.post("/api/memory/query", json={"repo_id": rid, "query": "retry payment transient timeout"})
        assert mq.status_code == 200
        assert len(mq.json()["evidence_hits"]) >= 1

        # Decision health
        dh = client.get(f"/api/decision-health?repo_id={rid}").json()
        assert dh["summary"]["total"] >= 1

        # Invariants
        invs = client.get(f"/api/invariants?repo_id={rid}").json()
        assert isinstance(invs, list)

        # Verifications
        ver = client.get(f"/api/verification?repo_id={rid}").json()
        assert ver["summary"]["total"] >= 1

        # Plan -> reject unapproved execute (409) -> approve -> execute -> report
        plan_resp = client.post(
            "/api/experiments/plan",
            json={
                "repo_id": rid,
                "experiment_type": "remove_function",
                "target_file": "payment_service.py",
                "target_function": "retry_payment",
                "description": "What if we removed the payment retry mechanism?",
            },
        )
        assert plan_resp.status_code == 200
        exp = plan_resp.json()
        assert exp["status"] == "awaiting_approval"

        unapproved = client.post(f"/api/experiments/{exp['id']}/execute")
        assert unapproved.status_code == 409

        appr_resp = client.post(f"/api/experiments/{exp['id']}/approve", json={"approved": True, "approved_by": "pytest"})
        assert appr_resp.status_code == 200
        assert appr_resp.json()["status"] == "approved"

        run_resp = client.post(f"/api/experiments/{exp['id']}/execute")
        assert run_resp.status_code == 200
        done = run_resp.json()
        assert done["status"] in ("completed", "completed_static_only")
        assert "retry_payment" in done["unified_diff"]

        exp_rep = client.get(f"/api/experiments/{exp['id']}/report")
        assert exp_rep.status_code == 200
        assert len(exp_rep.json()["runs"]) >= 1

        # Contracted repository endpoints & /api/v1 parity
        assert client.get("/api/health/live").status_code == 200
        assert client.get("/api/health/ready").status_code == 200
        assert client.get(f"/api/v1/repositories/{rid}/history").status_code == 200
        assert client.get(f"/api/v1/repositories/{rid}/decisions").status_code == 200
        assert client.get(f"/api/v1/repositories/{rid}/bugs").status_code == 200
        assert client.get(f"/api/v1/repositories/{rid}/invariants").status_code == 200
        assert client.get(f"/api/v1/repositories/{rid}/graph").status_code == 200
        assert client.get(f"/api/v1/repositories/{rid}/decision-health").status_code == 200
        assert client.get(f"/api/v1/repositories/{rid}/risks").status_code == 200
        assert client.get(f"/api/v1/repositories/{rid}/evidence").json()["total"] >= 1
        assert client.post(f"/api/v1/repositories/{rid}/ask", json={"query": "retry timeout"}).status_code == 200
        assert client.get("/api/v1/audit-logs").json()["total"] >= 1

        # Risk analysis
        rk = client.post(
            "/api/risks/analyze",
            json={
                "repo_id": rid,
                "target_files": ["payment_service.py"],
                "description": "Change retry backoff and currency normalization",
            },
        )
        assert rk.status_code == 200
        assert 0 <= rk.json()["score"] <= 100

        # Report generation + download
        rep = client.post(
            "/api/reports/generate",
            json={"repo_id": rid, "report_type": "repository_analysis"},
        )
        assert rep.status_code == 200
        rep_id = rep.json()["id"]
        dl_md = client.get(f"/api/reports/{rep_id}/download?fmt=markdown")
        assert dl_md.status_code == 200
        assert "CHRONOS" in dl_md.text

        # Global error envelope check
        nf = client.get("/api/repositories/does-not-exist")
        assert nf.status_code == 404
        assert nf.json()["error"]["code"] == "HTTP_404"
