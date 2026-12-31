import { MarketingFooter, MarketingNav } from "@/components/MarketingChrome";

const METRICS = [
  { name: "Historical Retrieval Accuracy", def: "Fraction of engineering 'why' queries where the ground-truth introducing commit or ADR appears in top-k evidence hits." },
  { name: "Evidence Precision", def: "Proportion of cited commit SHAs, file paths, and AST symbols that resolve accurately against repository history." },
  { name: "Counterfactual Reproducibility", def: "Ability to reconstruct the pre-/post-intervention repository state deterministically and reproduce diffs and test deltas." },
  { name: "Invariant Discovery Precision", def: "Share of surfaced co-change candidates validated by domain engineers as real coupling constraints (accounting for counterexamples)." },
  { name: "Decision Health Detection", def: "Recall and precision of flagging decisions whose documented validity conditions were violated by subsequent commits or dependencies." },
  { name: "Unsupported Causal Claim Rate", def: "Frequency of inferred statements lacking source provenance — actively suppressed by the Adversarial Verification Agent." },
];

export default function ResearchPage() {
  return (
    <div className="min-h-screen bg-chronos-bg text-chronos-text">
      <MarketingNav />
      <main className="pt-28 pb-20 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-chronos-cyan mb-2">Research & Evaluation</p>
        <h1 className="text-4xl font-bold tracking-tight">Evaluation Methodology</h1>
        <p className="mt-3 text-sm text-chronos-text-secondary max-w-2xl leading-relaxed">
          CHRONOS deliberately omits fabricated benchmark scores. Empirical results should only be
          reported from reproducible evaluation runs across labeled repository histories.
        </p>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-5">
          {METRICS.map((m) => (
            <div key={m.name} className="rounded-xl border border-chronos-border bg-chronos-card p-6">
              <h2 className="text-base font-semibold text-chronos-text">{m.name}</h2>
              <p className="mt-2 text-sm text-chronos-text-secondary leading-relaxed">{m.def}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-xl border border-chronos-border bg-chronos-card p-6">
          <h2 className="text-base font-semibold mb-2">Epistemic Separation Principle</h2>
          <p className="text-sm text-chronos-text-secondary leading-relaxed">
            Every knowledge-graph edge in CHRONOS carries an <code className="font-mono text-chronos-cyan">epistemic_type</code> attribute:
            <code className="font-mono text-chronos-text mx-1">observed</code> (directly extracted from Git/AST),
            <code className="font-mono text-chronos-text mx-1">inferred_causal</code> (hypothesized from commit/co-change patterns), or
            <code className="font-mono text-chronos-text mx-1">experimentally_supported</code> (verified through controlled sandbox execution).
          </p>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
