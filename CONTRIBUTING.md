# Contributing to CHRONOS

Thank you for contributing to **CHRONOS — Temporal Software Intelligence**.

## Local Development Setup

### Backend (FastAPI + SQLAlchemy + Alembic)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m alembic upgrade head
python -m uvicorn app.main:app --reload --port 8001
```

> Note: Port `8000` is the default in `.env.example`. If port `8000` is already occupied locally, run the backend on `8001` and point `frontend/.env.local` to `NEXT_PUBLIC_API_URL=http://127.0.0.1:8001/api`.

### Frontend (Next.js 15 + React 19 + TypeScript)

```powershell
cd frontend
npm install
npm run dev
```

## Verification Before Opening a PR

Run these checks locally before submitting changes:

```powershell
# Backend tests (scoped via backend/pytest.ini)
cd backend
python -m pytest -q

# Frontend typecheck and production build
cd ..\frontend
npx tsc --noEmit
npm run build
```

## Commit Style

Use concise lowercase descriptions with a slash prefix:

- `feat/...` — new features or API capabilities
- `ui/...` — frontend components, layouts, and visual updates
- `fix/...` — bug fixes
- `test/...` — automated tests or evaluation scripts
- `docs/...` — documentation updates
- `ci/...` — CI/CD workflows
- `chore/...` — tooling, config, and maintenance

## Safety & Hygiene Rules

- Never commit `.env`, `.env.local`, API keys, tokens, `backend/data/`, or SQLite databases (`*.db`).
- Keep counterfactual execution gated behind explicit developer approval (`/approve` before `/execute`).
- Never claim unverified test runs, synthetic benchmarks, or unexecuted sandbox results.
