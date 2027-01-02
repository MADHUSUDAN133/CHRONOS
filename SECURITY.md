# Security Policy

## Architectural Safety Controls

CHRONOS is designed around strict repository and execution boundaries:

1. **Secret Exclusion & Redaction**
   - Sensitive file paths (`.env*`, `*.pem`, `id_rsa`, credential files, `node_modules/`) are excluded from indexing via `app.utils.security.is_sensitive_path`.
   - Common credential/API key patterns are redacted before persistence or display via `app.utils.security.redact_secrets`.
   - Never commit `.env`, `.env.local`, or `backend/data/`.

2. **GitHub URL & Local Path Validation**
   - Remote GitHub URLs are validated strictly via `app.utils.security.validate_github_url` before cloning.
   - Local repository ingestion enforces safe path checks via `app.utils.security.safe_local_git_path`.

3. **Two-Step Counterfactual Execution Gate**
   - Experiments are created in `awaiting_approval` status.
   - Calling `POST /api/experiments/{exp_id}/execute` before explicit approval via `POST /api/experiments/{exp_id}/approve` returns HTTP `409`.
   - Approval, rejection, and execution events are written to `audit_logs`.

4. **Sandboxed Execution Honesty**
   - When Docker is available, counterfactual experiments run inside resource-limited containers (`EXPERIMENT_TIMEOUT_SECONDS`, `EXPERIMENT_MEMORY_LIMIT`, `EXPERIMENT_CPU_LIMIT`, `EXPERIMENT_NETWORK_DISABLED=true`).
   - When Docker is unavailable, CHRONOS reports `docker_sandbox_available: false` and operates in static diff-only mode rather than executing untrusted repository code on the host machine.

## Reporting a Vulnerability

If you discover a security issue in CHRONOS, please avoid opening a public issue with exploit details. Report it privately to the repository maintainer via GitHub Security Advisories on this repository with reproduction steps and affected endpoints/files.
