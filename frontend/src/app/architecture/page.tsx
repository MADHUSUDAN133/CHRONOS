import { MarketingFooter, MarketingNav } from "@/components/MarketingChrome";

export default function ArchitecturePage() {
  return (
    <div className="min-h-screen bg-chronos-bg text-chronos-text">
      <MarketingNav />
      <main className="pt-28 pb-20 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-chronos-cyan mb-2">Technical Architecture</p>
        <h1 className="text-4xl font-bold tracking-tight">System Design & Security Model</h1>
        <p className="mt-3 text-sm text-chronos-text-secondary max-w-2xl">
          Deterministic Python tools perform all Git, AST, graph, and sandbox operations; LLMs are
          optional and strictly bounded behind structured Pydantic schemas and adversarial verification.
        </p>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            { layer: "Frontend", stack: "Next.js 15 · React 19 · TypeScript · Tailwind · React Flow · Recharts · Framer Motion" },
            { layer: "API & Orchestration", stack: "FastAPI · Pydantic v2 · LangGraph StateGraph (with deterministic fallback)" },
            { layer: "AI Abstraction", stack: "Gemini API · OpenAI API · Ollama · Deterministic Evidence-Grounded Mode" },
            { layer: "Relational Store", stack: "PostgreSQL (Docker Compose) · SQLite (automatic local dev fallback)" },
            { layer: "Knowledge Graph", stack: "Neo4j 5.24 Cypher schema · Persistent JSON graph engine fallback" },
            { layer: "Vector Retrieval", stack: "Qdrant v1.12 · Persistent local TF-IDF cosine evidence index fallback" },
          ].map((item) => (
            <div key={item.layer} className="rounded-xl border border-chronos-border bg-chronos-card p-5">
              <div className="text-[11px] font-mono uppercase tracking-wider text-chronos-violet mb-2">{item.layer}</div>
              <p className="text-sm text-chronos-text-secondary leading-relaxed">{item.stack}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-xl border border-chronos-border bg-chronos-card p-6">
          <h2 className="text-lg font-semibold mb-4">Counterfactual Sandbox Security Guarantees</h2>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-chronos-text-secondary font-mono text-xs">
            <li className="rounded-lg bg-chronos-bg border border-chronos-border p-3">1. Never execute arbitrary repository code directly on host.</li>
            <li className="rounded-lg bg-chronos-bg border border-chronos-border p-3">2. Docker containers run with --network none and CPU/mem caps.</li>
            <li className="rounded-lg bg-chronos-bg border border-chronos-border p-3">3. Original repository is never mutated; disposable copies cleaned up.</li>
            <li className="rounded-lg bg-chronos-bg border border-chronos-border p-3">4. Secret files (.env, *.pem, *.key, id_rsa) excluded from ingestion.</li>
            <li className="rounded-lg bg-chronos-bg border border-chronos-border p-3">5. Explicit user approval required before experiment execution.</li>
            <li className="rounded-lg bg-chronos-bg border border-chronos-border p-3">6. Unexecuted tests are reported honestly — never fabricated.</li>
          </ul>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
