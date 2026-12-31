import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { MarketingFooter, MarketingNav } from "@/components/MarketingChrome";

export default function ProductPage() {
  return (
    <div className="min-h-screen bg-chronos-bg text-chronos-text">
      <MarketingNav />
      <main className="pt-28 pb-20 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-chronos-cyan mb-2">Product Overview</p>
        <h1 className="text-4xl font-bold tracking-tight max-w-3xl">
          Executable causal history for engineering teams.
        </h1>
        <p className="mt-4 text-base text-chronos-text-secondary max-w-2xl leading-relaxed">
          Traditional code assistants only see the current working tree. CHRONOS treats Git history,
          pull requests, documentation, bugs, tests, and controlled counterfactual experiments as a
          single evidence-grounded intelligence substrate.
        </p>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            {
              title: "Historical Context Recovery",
              points: [
                "Reconstruct commit timelines, diffs, and function-level lineages.",
                "Separate documented ADR rationale from strongly or weakly inferred hypotheses.",
                "Keep source references attached to every single extracted fact.",
              ],
            },
            {
              title: "Controlled Counterfactual Investigation",
              points: [
                "Plan targeted interventions: remove function, revert commit, change config, remove dependency.",
                "Explicit human approval gate before running any isolated experiment.",
                "Docker-isolated sandbox execution when available, with honest static fallback otherwise.",
              ],
            },
            {
              title: "Proactive Architectural Hygiene",
              points: [
                "Monitor decision validity conditions across dependencies, configs, and bug activity.",
                "Surface candidate co-change invariants along with solo-change counterexamples.",
                "Generate grounded regression risk assessments before merging changes.",
              ],
            },
            {
              title: "Adversarial Self-Checking",
              points: [
                "Every claim is challenged against actual commit SHAs and HEAD AST symbols.",
                "Unsupported or weakly inferred claims automatically have confidence downgraded.",
                "Export auditable Markdown and PDF engineering intelligence reports.",
              ],
            },
          ].map((sec) => (
            <div key={sec.title} className="rounded-xl border border-chronos-border bg-chronos-card p-6">
              <h2 className="text-lg font-semibold mb-4">{sec.title}</h2>
              <ul className="space-y-2.5 text-sm text-chronos-text-secondary">
                {sec.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-chronos-cyan shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12">
          <Link href="/app" className="inline-flex items-center gap-2 rounded-lg bg-chronos-violet hover:bg-[#7C3AED] text-white text-sm font-medium px-5 py-2.5 transition">
            Open Workspace <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
