import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MarketingFooter, MarketingNav } from "@/components/MarketingChrome";

const MODULES = [
  { id: "M1", title: "Repository Archaeology Engine", route: "/app/repositories", detail: "Ingests public GitHub URLs and local Git repositories via GitPython, extracts commits, diffs, branches, tags, AST symbols, imports, dependencies, docs, and tests while excluding secrets and generated artifacts." },
  { id: "M2", title: "Historical Engineering Decision Intelligence", route: "/app/memory", detail: "Produces structured DecisionRecord entries tagged with provenance: explicitly_documented, strongly_inferred, weakly_inferred, or unknown. Never fabricates engineering rationale." },
  { id: "M3", title: "Temporal Engineering Knowledge Graph", route: "/app/knowledge-graph", detail: "Schema built for Neo4j (with persistent local fallback for zero-setup dev) connecting 14 node types and 12 epistemic relationship types with confidence, timestamps, and validity windows." },
  { id: "M4", title: "Counterfactual Code Laboratory", route: "/app/counterfactual-lab", detail: "Builds approval-gated intervention plans, creates isolated disposable repository copies, applies real edits, computes split diffs and static call-site impacts, and runs tests inside no-network Docker sandboxes when available." },
  { id: "M5", title: "Engineering Decision Expiration Detector", route: "/app/decision-health", detail: "Computes transparent weighted health scores from code integrity, dependency hygiene, assumption drift, and bug/test signals. Never marks a decision outdated solely because of age." },
  { id: "M6", title: "Hidden Engineering Knowledge Discovery", route: "/app/invariants", detail: "Analyzes co-modified file sets and bug-fix regressions with support count, Jaccard similarity, co-change ratio, and explicit counterexamples. Correlations are clearly marked as hypotheses." },
  { id: "M7", title: "Adversarial Verification & Future Risk", route: "/app/verification", detail: "Verifies commit SHAs and HEAD symbols deterministically, downgrades unsupported claims, and produces factor-based change risk hypotheses with uncertainties (never fabricated failure probabilities)." },
];

export default function CapabilitiesPage() {
  return (
    <div className="min-h-screen bg-chronos-bg text-chronos-text">
      <MarketingNav />
      <main className="pt-28 pb-20 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-chronos-violet mb-2">Capabilities</p>
        <h1 className="text-4xl font-bold tracking-tight">Seven Core Modules</h1>
        <p className="mt-3 text-sm text-chronos-text-secondary max-w-2xl">
          Every module is wired to real backend APIs and deterministic analysis engines.
        </p>

        <div className="mt-10 space-y-4">
          {MODULES.map((m) => (
            <div key={m.id} className="rounded-xl border border-chronos-border bg-chronos-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="max-w-3xl">
                <div className="flex items-center gap-2.5 mb-2">
                  <span className="rounded bg-chronos-elevated border border-chronos-border px-2 py-0.5 text-[11px] font-mono text-chronos-cyan">
                    {m.id}
                  </span>
                  <h2 className="text-base font-semibold">{m.title}</h2>
                </div>
                <p className="text-sm text-chronos-text-secondary leading-relaxed">{m.detail}</p>
              </div>
              <Link
                href={m.route}
                className="inline-flex items-center gap-1.5 rounded-lg border border-chronos-border bg-chronos-elevated hover:border-chronos-violet px-3.5 py-2 text-xs font-mono text-chronos-text shrink-0 transition"
              >
                Launch <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
