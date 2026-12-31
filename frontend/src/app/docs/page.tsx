import Link from "next/link";
import { MarketingFooter, MarketingNav } from "@/components/MarketingChrome";

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-chronos-bg text-chronos-text">
      <MarketingNav />
      <main className="pt-28 pb-20 mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-8">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-chronos-violet mb-2">Documentation</p>
          <h1 className="text-4xl font-bold tracking-tight">Quick Start & API Reference</h1>
        </div>

        <div className="rounded-xl border border-chronos-border bg-chronos-card p-6 space-y-4">
          <h2 className="text-lg font-semibold">1. Local Development Setup</h2>
          <pre className="rounded-lg bg-chronos-bg border border-chronos-border p-4 text-xs font-mono text-chronos-text-secondary overflow-x-auto">{`# Backend (FastAPI — runs immediately with SQLite + local graph/vector fallbacks)
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Frontend (Next.js App Router)
cd frontend
npm install
npm run dev`}</pre>
          <p className="text-xs text-chronos-muted">
            On first startup, the backend initializes a real multi-commit local sample repository
            (<code className="font-mono">chronos-payments-demo</code>) flagged as a sample so every view is immediately inspectable.
          </p>
        </div>

        <div className="rounded-xl border border-chronos-border bg-chronos-card p-6 space-y-4">
          <h2 className="text-lg font-semibold">2. Full Stack with Docker Compose</h2>
          <pre className="rounded-lg bg-chronos-bg border border-chronos-border p-4 text-xs font-mono text-chronos-text-secondary overflow-x-auto">{`cp .env.example .env
docker compose up --build`}</pre>
          <p className="text-xs text-chronos-muted">
            Starts PostgreSQL 16, Neo4j 5.24, Qdrant 1.12, the FastAPI backend (<code className="font-mono">:8000</code>),
            and the Next.js frontend (<code className="font-mono">:3000</code>).
          </p>
        </div>

        <div className="rounded-xl border border-chronos-border bg-chronos-card p-6 space-y-3">
          <h2 className="text-lg font-semibold">3. Core Backend Endpoints</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono text-chronos-text-secondary">
            {[
              "GET  /api/health",
              "GET  /api/overview",
              "POST /api/repositories",
              "GET  /api/repositories/{id}",
              "POST /api/memory/query",
              "GET  /api/graph",
              "POST /api/experiments/plan",
              "POST /api/experiments/{id}/approve",
              "GET  /api/decision-health",
              "GET  /api/invariants",
              "GET  /api/verification",
              "POST /api/risks/analyze",
              "GET  /api/agents",
              "POST /api/reports/generate",
            ].map((ep) => (
              <div key={ep} className="rounded bg-chronos-bg border border-chronos-border px-3 py-2">{ep}</div>
            ))}
          </div>
          <div className="pt-2">
            <Link href="/app" className="text-xs font-mono text-chronos-cyan hover:underline">
              → Open live CHRONOS workspace
            </Link>
          </div>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
