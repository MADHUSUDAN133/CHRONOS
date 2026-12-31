"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Clock,
  Cpu,
  Eye,
  FlaskConical,
  GitBranch,
  Layers,
  Lock,
  Network,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { MarketingFooter, MarketingNav } from "@/components/MarketingChrome";
import { HeroTemporalGraph } from "@/components/HeroTemporalGraph";
import { cn } from "@/lib/utils";

const STAGES = [
  {
    id: "reconstruct",
    num: "01",
    title: "Reconstruct",
    headline: "Mine every commit, diff, symbol and ADR into a structured timeline.",
    desc: "CHRONOS uses GitPython, AST parsing, dependency extraction and doc readers to turn raw repository history into linked, secret-free engineering records.",
    artifacts: ["Commits & diffs", "Function lineages", "Dependency manifests", "Matched unit tests"],
    route: "/app/repositories",
  },
  {
    id: "connect",
    num: "02",
    title: "Connect",
    headline: "Map observed facts and causal hypotheses in a temporal knowledge graph.",
    desc: "Link commits, bugs, files, functions, decisions, tests and invariants across 12 typed relationships — tagging each edge with its epistemic status and confidence.",
    artifacts: ["14 node types", "12 relation types", "Neo4j Cypher schema", "Confidence & timestamps"],
    route: "/app/knowledge-graph",
  },
  {
    id: "experiment",
    num: "03",
    title: "Experiment",
    headline: "Investigate alternative histories safely inside isolated sandboxes.",
    desc: "Plan controlled interventions — remove a function, revert a commit, alter a config — require explicit approval, apply edits in disposable copies, and inspect real diffs.",
    artifacts: ["Approval gate", "Isolated worktrees", "Split code diffs", "Honest limitations"],
    route: "/app/counterfactual-lab",
  },
  {
    id: "verify",
    num: "04",
    title: "Verify",
    headline: "Challenge every AI conclusion before it becomes engineering guidance.",
    desc: "The Adversarial Verification Agent deterministically checks commit SHAs, HEAD file/AST existence, provenance tags and counterexamples — downgrading unsupported claims.",
    artifacts: ["SHA verification", "HEAD AST audit", "Counterexample check", "Confidence delta"],
    route: "/app/verification",
  },
];

const SCENARIOS = [
  {
    id: "retry",
    label: "Remove retry_payment",
    question: "What if the payment retry mechanism had never been introduced?",
    file: "payment_service.py",
    left: `def charge_card(amount_cents, currency, gateway_fn):
    normalized = currency.strip().upper()
    try:
        tx_id, attempts = retry_payment(
            lambda: gateway_fn(amount_cents, normalized)
        )
        record_entry(tx_id, amount_cents, normalized)
        return PaymentResult(ok=True, transaction_id=tx_id, attempts=attempts)
    except TRANSIENT_ERRORS as exc:
        return PaymentResult(ok=False, error=str(exc))`,
    right: `# [CHRONOS COUNTERFACTUAL] Function removed for experiment
def retry_payment(*args, **kwargs):
    raise RuntimeError("Counterfactual intervention: removed")

# Static + Sandbox Impact Findings:
# - charge_card() retains call site to retry_payment()
# - test_retry_payment_recovers_from_transient_timeout
#   covers transient TimeoutError recovery (INC-104)`,
    delta: "+3 / -10 lines · 1 active call site detected",
  },
  {
    id: "cache",
    label: "Disable TTL cache",
    question: "What if merchant gateway config caching were removed in multi-worker mode?",
    file: "cache_service.py",
    left: `def get_or_load(key, loader, ttl_seconds=CACHE_TTL_SECONDS):
    now = time.monotonic()
    entry = _CACHE.get(key)
    if entry is not None and now < entry[0]:
        return entry[1]
    value = loader()
    _CACHE[key] = (now + ttl_seconds, value)
    return value`,
    right: `# [CHRONOS COUNTERFACTUAL] Bypass in-memory TTL cache
def get_or_load(key, loader, ttl_seconds=CACHE_TTL_SECONDS):
    return loader()

# Static + Decision Health Context:
# - Removes stale cross-worker cache divergence
# - Increases upstream loader invocations per request
# - Linked decision flagged for MULTI_WORKER_MODE review`,
    delta: "+1 / -6 lines · Decision health drift flagged",
  },
];

const AGENTS = [
  { id: "arch", code: "A01", name: "Repository Archaeologist", role: "History & AST", tools: "GitPython · AST · Dependency Parser", inputs: "Repo URL or local Git path", outputs: "Commits, diffs, symbols, imports" },
  { id: "dec", code: "A02", name: "Decision Intelligence", role: "Rationale Mining", tools: "Decision Marker Parser · LLM Abstraction", inputs: "Commits, ADRs, issues, docs", outputs: "Structured DecisionRecord[]" },
  { id: "bug", code: "A03", name: "Bug Historian", role: "Regression Lineage", tools: "Commit Classifier · Blame Tracer", inputs: "Bugfix commits & affected files", outputs: "BugRecord[] with introducer link" },
  { id: "inv", code: "A04", name: "Hidden Invariant Discovery", role: "Co-Change Rules", tools: "Co-Change Matrix · Counterexample Audit", inputs: "Commit file sets & bugs", outputs: "Candidate invariants + counterexamples" },
  { id: "hlth", code: "A05", name: "Decision Health", role: "Expiration Detector", tools: "Weighted Health Scorer · Drift Checker", inputs: "Decisions, deps, config changes", outputs: "Health score + factor breakdown" },
  { id: "cf", code: "A06", name: "Counterfactual Planner", role: "Experiment Design", tools: "Worktree Planner · Docker Sandbox Gate", inputs: "Target commit / function / patch", outputs: "Approval-gated experiment plan" },
  { id: "ver", code: "A07", name: "Adversarial Verification", role: "Claim Auditing", tools: "SHA Verifier · HEAD AST Checker", inputs: "Claims & current repository HEAD", outputs: "Verified / downgraded status" },
  { id: "risk", code: "A08", name: "Future Risk Analysis", role: "Change Impact", tools: "Dependency Fan-In · Weighted Risk Index", inputs: "Proposed change / diff", outputs: "Grounded risk hypotheses & tests" },
];

export default function LandingPage() {
  const [activeStage, setActiveStage] = useState(STAGES[0]);
  const [activeScenario, setActiveScenario] = useState(SCENARIOS[0]);
  const [selectedAgent, setSelectedAgent] = useState(AGENTS[0]);

  return (
    <div className="min-h-screen bg-chronos-bg text-chronos-text selection:bg-chronos-violet/30 selection:text-white">
      <MarketingNav />

      {/* ================================================================= */}
      {/* HERO — Editorial Neo-Grotesque + Interactive Temporal Graph       */}
      {/* ================================================================= */}
      <section className="relative pt-28 pb-16 sm:pt-36 sm:pb-20 overflow-hidden chronos-grid-bg">
        {/* Restrained ambient radial glow */}
        <div
          className="pointer-events-none absolute -top-28 left-[18%] h-[460px] w-[560px] rounded-full opacity-[0.16] blur-3xl"
          style={{ background: "radial-gradient(circle, #8B5CF6 0%, #38BDF8 45%, transparent 72%)" }}
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <motion.div
              className="lg:col-span-6"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-chronos-border bg-chronos-card/80 px-3 py-1 text-[10px] font-mono uppercase tracking-[0.16em] text-chronos-text-secondary mb-7">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
                Temporal Software Intelligence · v1.0
              </div>

              <h1 className="text-5xl sm:text-6xl lg:text-[72px] font-display font-extrabold leading-[0.94] tracking-[-0.045em] text-chronos-text">
                Your code has a history.{" "}
                <span className="relative inline-block">
                  <span className="chronos-text-gradient">CHRONOS</span>
                  <svg
                    viewBox="0 0 280 14"
                    fill="none"
                    className="absolute -bottom-1.5 left-0 w-full h-3 pointer-events-none"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M3 10C68 3 192 2 277 8"
                      stroke="url(#underlineGrad)"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                    <defs>
                      <linearGradient id="underlineGrad" x1="0" y1="0" x2="280" y2="0" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#8B5CF6" />
                        <stop offset="1" stopColor="#38BDF8" />
                      </linearGradient>
                    </defs>
                  </svg>
                </span>{" "}
                knows why.
              </h1>

              <p className="mt-7 max-w-lg text-[15px] sm:text-base font-light text-chronos-text-secondary leading-[1.7]">
                An agentic AI platform that reconstructs engineering decisions, maps temporal
                code relationships, runs isolated counterfactual experiments, and challenges its
                own conclusions with real evidence.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  href="/app"
                  className="inline-flex items-center gap-2 rounded-lg bg-chronos-violet hover:bg-[#7C3AED] text-white text-sm font-medium px-5 py-3 transition shadow-[0_10px_30px_-10px_rgba(139,92,246,0.65)]"
                >
                  Open Workspace <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/app/knowledge-graph"
                  className="inline-flex items-center gap-2 rounded-lg border border-chronos-border bg-chronos-card hover:bg-chronos-elevated text-chronos-text text-sm font-medium px-5 py-3 transition"
                >
                  Explore Graph <ArrowUpRight className="h-4 w-4 text-chronos-cyan" />
                </Link>
              </div>
            </motion.div>

            <motion.div
              className="lg:col-span-6"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08 }}
            >
              <HeroTemporalGraph />
            </motion.div>
          </div>

          {/* Sharp Technical Manifest Panel (inspired by reference image's dark NOW block) */}
          <div className="mt-14 relative rounded-sm">
            <div
              className="hidden sm:block absolute -right-1.5 -bottom-1.5 inset-0 rounded-sm bg-gradient-to-br from-chronos-violet to-chronos-cyan opacity-80"
              aria-hidden="true"
            />
            <div className="relative rounded-sm border border-chronos-border bg-[#111114] px-6 py-5 sm:px-8 sm:py-6">
              <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.18em] text-chronos-cyan mb-4">
                <span className="h-1.5 w-1.5 rounded-full bg-chronos-violet" />
                System Manifest
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-y-3 gap-x-8 text-[13px]">
                <div className="flex flex-col gap-0.5">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-chronos-muted">Modules</dt>
                  <dd className="font-medium text-chronos-text">7 integrated analysis engines</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-chronos-muted">Orchestration</dt>
                  <dd className="font-medium text-chronos-text">8 specialized LangGraph agents</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-chronos-muted">Knowledge Graph</dt>
                  <dd className="font-medium text-chronos-text">14 nodes · 12 epistemic edges</dd>
                </div>
                <div className="flex flex-col gap-0.5">
                  <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-chronos-muted">Guarantee</dt>
                  <dd className="font-medium text-chronos-text">0 fabricated claims or test scores</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* EDITORIAL PROBLEM STATEMENT — Reference-inspired split prose      */}
      {/* ================================================================= */}
      <section className="py-24 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.16em] text-chronos-cyan mb-4">
              <ArrowRight className="h-3.5 w-3.5 text-chronos-violet" /> The Reality of Real Codebases
            </div>
            <h2 className="text-3xl sm:text-5xl font-display font-extrabold tracking-[-0.04em] leading-[1.02]">
              Software remembers everything. Developers don&apos;t.
            </h2>
          </div>
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 text-[14px] text-chronos-text-secondary leading-[1.7]">
            <p>
              Standard coding assistants inspect the files sitting in HEAD today. They miss the
              incident that forced a retry loop, the subtle contract coupling two services together,
              and the outdated assumption hiding inside an old dependency pin.
            </p>
            <p>
              CHRONOS reads the entire history first — connecting commits, ADRs, bug fixes, tests,
              and runtime configs into verifiable evidence before proposing what changes next.
            </p>
          </div>
        </div>

        <div className="mt-14 divide-y divide-chronos-border border-y border-chronos-border">
          {[
            { num: "01", icon: Clock, title: "Lost Engineering Context", desc: "Why was this branch introduced? Which incident forced this fallback? Without decision provenance, teams either fear touching legacy code or delete critical safeguards." },
            { num: "02", icon: Layers, title: "Hidden Co-Change Rules", desc: "Critical invariants rarely live in docs. They emerge as repeated file pairs, config couplings, and regression commits when only half of a contract was updated." },
            { num: "03", icon: ShieldAlert, title: "Unverified Assumptions", desc: "Estimating the blast radius of removing a retry, cache, or dependency by guesswork risks silent outages. Counterfactual investigation turns guesses into observations." },
          ].map((item) => (
            <div
              key={item.num}
              className="group grid grid-cols-1 md:grid-cols-12 gap-4 py-7 items-center hover:bg-chronos-card/40 px-2 sm:px-4 -mx-2 sm:-mx-4 rounded-lg transition"
            >
              <span className="md:col-span-1 font-mono text-xs text-chronos-muted group-hover:text-chronos-cyan transition">
                {item.num}
              </span>
              <div className="md:col-span-4 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-chronos-border bg-chronos-card text-chronos-violet shrink-0">
                  <item.icon className="h-4 w-4" />
                </div>
                <h3 className="text-lg font-display font-bold tracking-[-0.02em] text-chronos-text">
                  {item.title}
                </h3>
              </div>
              <p className="md:col-span-7 text-sm font-light text-chronos-text-secondary leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ================================================================= */}
      {/* INTERACTIVE 4-STAGE METHOD                                        */}
      {/* ================================================================= */}
      <section className="py-20 border-y border-chronos-border bg-chronos-secondary/50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-chronos-violet mb-3">
              The CHRONOS Method
            </p>
            <h2 className="text-3xl sm:text-4xl font-display font-extrabold tracking-[-0.035em]">
              From raw Git history to verified intelligence.
            </h2>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-6">
            {STAGES.map((st) => {
              const active = activeStage.id === st.id;
              return (
                <button
                  key={st.id}
                  onClick={() => setActiveStage(st)}
                  className={cn(
                    "text-left rounded-xl border px-4 py-3.5 transition",
                    active
                      ? "border-chronos-violet bg-chronos-elevated"
                      : "border-chronos-border bg-chronos-card hover:border-[#3F3F46]"
                  )}
                >
                  <div className={cn("font-mono text-[10px]", active ? "text-chronos-cyan" : "text-chronos-muted")}>
                    {st.num}
                  </div>
                  <div className="mt-1 text-base font-display font-bold tracking-[-0.02em] text-chronos-text">
                    {st.title}
                  </div>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeStage.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
              className="rounded-2xl border border-chronos-border bg-chronos-card p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
            >
              <div className="lg:col-span-7">
                <h3 className="text-2xl sm:text-3xl font-display font-bold tracking-[-0.03em] text-chronos-text leading-[1.1]">
                  {activeStage.headline}
                </h3>
                <p className="mt-3 text-sm font-light text-chronos-text-secondary leading-relaxed max-w-2xl">
                  {activeStage.desc}
                </p>
                <Link
                  href={activeStage.route}
                  className="mt-5 inline-flex items-center gap-1.5 text-xs font-mono text-chronos-cyan hover:underline"
                >
                  Open {activeStage.title} module <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="lg:col-span-5 grid grid-cols-2 gap-2.5">
                {activeStage.artifacts.map((art) => (
                  <div
                    key={art}
                    className="rounded-lg border border-chronos-border bg-chronos-bg px-3.5 py-3 text-xs font-mono text-chronos-text-secondary flex items-center gap-2"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E] shrink-0" />
                    <span>{art}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* ================================================================= */}
      {/* BENTO GRID — 7 CORE CAPABILITIES                                  */}
      {/* ================================================================= */}
      <section id="capabilities" className="py-24 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12 gap-4">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-chronos-cyan mb-2">
              Core Innovations
            </p>
            <h2 className="text-3xl sm:text-4xl font-display font-extrabold tracking-[-0.035em]">
              Seven integrated engines.
            </h2>
          </div>
          <Link href="/capabilities" className="inline-flex items-center gap-1.5 text-xs font-mono text-chronos-violet hover:underline">
            View full specs <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
          {/* Featured wide tile 1 */}
          <Link
            href="/app/knowledge-graph"
            className="md:col-span-4 group rounded-2xl border border-chronos-border bg-chronos-card p-6 hover:border-chronos-cyan/50 transition flex flex-col justify-between min-h-[220px]"
          >
            <div>
              <div className="flex items-center justify-between mb-5">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-chronos-bg border border-chronos-border text-chronos-cyan">
                  <Network className="h-5 w-5" />
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-chronos-muted">Module 03</span>
              </div>
              <h3 className="text-2xl font-display font-bold tracking-[-0.025em] text-chronos-text">
                Temporal Knowledge Graph
              </h3>
              <p className="mt-2 max-w-xl text-sm font-light text-chronos-text-secondary">
                Navigate commits, bugs, files, functions, decisions, tests and experiments in an
                interactive React Flow graph backed by Neo4j schema — separating observed facts
                from inferred causal hypotheses.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-2 text-[10px] font-mono">
              <span className="rounded-full border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-2.5 py-0.5 text-chronos-violet">observed</span>
              <span className="rounded-full border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-2.5 py-0.5 text-[#F59E0B]">inferred_causal</span>
              <span className="rounded-full border border-[#22C55E]/35 bg-[#22C55E]/10 px-2.5 py-0.5 text-[#22C55E]">experimentally_supported</span>
            </div>
          </Link>

          {/* Compact tile 2 */}
          <Link
            href="/app/repositories"
            className="md:col-span-2 group rounded-2xl border border-chronos-border bg-chronos-card p-6 hover:border-chronos-violet/50 transition flex flex-col justify-between min-h-[220px]"
          >
            <div>
              <div className="flex items-center justify-between mb-5">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-chronos-bg border border-chronos-border text-chronos-violet">
                  <GitBranch className="h-5 w-5" />
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-chronos-muted">Module 01</span>
              </div>
              <h3 className="text-xl font-display font-bold tracking-[-0.025em]">Repository Archaeology</h3>
              <p className="mt-2 text-xs font-light text-chronos-text-secondary leading-relaxed">
                GitPython + AST symbol tracking, dependency manifests, diffs and secret exclusion.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-[11px] font-mono text-chronos-muted group-hover:text-chronos-text">
              Inspect diffs <ArrowRight className="h-3 w-3" />
            </span>
          </Link>

          {/* Three balanced tiles */}
          {[
            { mod: "Module 02", icon: Clock, title: "Decision Intelligence", desc: "Structured decision records explicitly tagged documented, inferred, or unknown.", href: "/app/memory", color: "text-chronos-violet" },
            { mod: "Module 05", icon: Activity, title: "Decision Health", desc: "Weighted expiration scoring across dependencies, drift, and tests — never age alone.", href: "/app/decision-health", color: "text-[#F59E0B]" },
            { mod: "Module 06", icon: Radar, title: "Hidden Invariants", desc: "Co-change pattern discovery audited with explicit solo-change counterexamples.", href: "/app/invariants", color: "text-chronos-cyan" },
          ].map((c) => (
            <Link
              key={c.title}
              href={c.href}
              className="md:col-span-2 group rounded-2xl border border-chronos-border bg-chronos-card p-6 hover:border-[#3F3F46] transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <c.icon className={cn("h-5 w-5", c.color)} />
                  <span className="font-mono text-[10px] uppercase tracking-wider text-chronos-muted">{c.mod}</span>
                </div>
                <h3 className="text-lg font-display font-bold tracking-[-0.02em]">{c.title}</h3>
                <p className="mt-2 text-xs font-light text-chronos-text-secondary leading-relaxed">{c.desc}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-[11px] font-mono text-chronos-muted group-hover:text-chronos-text">
                Explore <ArrowRight className="h-3 w-3" />
              </span>
            </Link>
          ))}

          {/* Flagship wide tile 2 */}
          <Link
            href="/app/counterfactual-lab"
            className="md:col-span-4 group rounded-2xl border border-chronos-border bg-chronos-card p-6 hover:border-[#22C55E]/50 transition flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-chronos-bg border border-chronos-border text-[#22C55E]">
                  <FlaskConical className="h-5 w-5" />
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-chronos-muted">Module 04 · Flagship</span>
              </div>
              <h3 className="text-2xl font-display font-bold tracking-[-0.025em]">Counterfactual Code Laboratory</h3>
              <p className="mt-2 max-w-xl text-sm font-light text-chronos-text-secondary">
                Generate approval-gated experiment plans, apply real edits inside isolated disposable
                copies, run tests inside no-network Docker sandboxes when available, and report honest
                limitations whenever execution is skipped.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-mono text-[#22C55E]">
              <Lock className="h-3.5 w-3.5" /> Two-step approval &amp; isolated execution
            </span>
          </Link>

          {/* Compact tile 7 */}
          <Link
            href="/app/verification"
            className="md:col-span-2 group rounded-2xl border border-chronos-border bg-chronos-card p-6 hover:border-chronos-violet/50 transition flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <ShieldCheck className="h-5 w-5 text-chronos-cyan" />
                <span className="font-mono text-[10px] uppercase tracking-wider text-chronos-muted">Module 07</span>
              </div>
              <h3 className="text-lg font-display font-bold tracking-[-0.02em]">Adversarial Verification</h3>
              <p className="mt-2 text-xs font-light text-chronos-text-secondary leading-relaxed">
                Audits SHAs, HEAD AST symbols, and missing evidence — automatically downgrading unsupported claims.
              </p>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-[11px] font-mono text-chronos-muted group-hover:text-chronos-text">
              Inspect audits <ArrowRight className="h-3 w-3" />
            </span>
          </Link>
        </div>
      </section>

      {/* ================================================================= */}
      {/* FLAGSHIP COUNTERFACTUAL SCENARIO SWITCHER                         */}
      {/* ================================================================= */}
      <section className="py-24 border-y border-chronos-border bg-[#0C0C0F]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-3 py-0.5 text-[10px] font-mono uppercase tracking-[0.14em] text-[#F59E0B] mb-3">
                Illustrative Demonstration
              </span>
              <h2 className="text-3xl sm:text-5xl font-display font-extrabold tracking-[-0.04em]">
                What if that code never existed?
              </h2>
              <p className="mt-2.5 text-sm font-light text-chronos-text-secondary max-w-xl">
                Toggle between sample counterfactual questions below. Real isolated experiments run in the Laboratory.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  onClick={() => setActiveScenario(sc)}
                  className={cn(
                    "rounded-lg border px-3.5 py-2 text-xs font-mono transition",
                    activeScenario.id === sc.id
                      ? "border-chronos-violet bg-chronos-violet/15 text-chronos-text"
                      : "border-chronos-border bg-chronos-card text-chronos-muted hover:text-chronos-text"
                  )}
                >
                  {sc.label}
                </button>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeScenario.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="text-chronos-text flex items-center gap-2">
                  <Terminal className="h-3.5 w-3.5 text-chronos-cyan" />
                  &ldquo;{activeScenario.question}&rdquo;
                </span>
                <span className="text-chronos-muted">{activeScenario.delta}</span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl border border-chronos-border bg-chronos-bg overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-chronos-border bg-[#111114]">
                    <span className="font-mono text-xs text-chronos-text">{activeScenario.file}</span>
                    <span className="font-mono text-[10px] text-chronos-cyan">BASELINE</span>
                  </div>
                  <pre className="p-4 text-[12px] font-mono leading-6 text-chronos-text-secondary overflow-x-auto">
                    {activeScenario.left}
                  </pre>
                </div>

                <div className="rounded-xl border border-[#F59E0B]/35 bg-chronos-bg overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-2.5 border-b border-chronos-border bg-[#111114]">
                    <span className="font-mono text-xs text-chronos-text">{activeScenario.file} (counterfactual)</span>
                    <span className="font-mono text-[10px] text-[#F59E0B]">ISOLATED COPY</span>
                  </div>
                  <pre className="p-4 text-[12px] font-mono leading-6 text-[#FDE68A]/90 overflow-x-auto">
                    {activeScenario.right}
                  </pre>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2 text-[11px] font-mono text-chronos-muted">
              {["1. Plan", "2. Approve", "3. Isolate", "4. Diff & Test", "5. Verify"].map((st) => (
                <span key={st} className="rounded border border-chronos-border bg-chronos-card px-2.5 py-1">
                  {st}
                </span>
              ))}
            </div>
            <Link
              href="/app/counterfactual-lab"
              className="inline-flex items-center gap-2 rounded-lg bg-chronos-violet hover:bg-[#7C3AED] text-white text-sm font-medium px-5 py-2.5 transition"
            >
              <FlaskConical className="h-4 w-4" /> Explore the Laboratory
            </Link>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* 8-AGENT LANGGRAPH ORCHESTRATION                                   */}
      {/* ================================================================= */}
      <section className="py-24 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12">
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-chronos-violet mb-2">
            Multi-Agent Architecture
          </p>
          <h2 className="text-3xl sm:text-4xl font-display font-extrabold tracking-[-0.035em]">
            Eight specialized agents. One typed state graph.
          </h2>
          <p className="mt-3 text-sm font-light text-chronos-text-secondary">
            Each agent owns distinct deterministic tools, Pydantic output contracts, and explicit
            verification boundaries — never eight clones of the same prompt.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {AGENTS.map((ag) => {
              const active = selectedAgent.id === ag.id;
              return (
                <button
                  key={ag.id}
                  onClick={() => setSelectedAgent(ag)}
                  className={cn(
                    "text-left rounded-xl border p-4 transition",
                    active
                      ? "border-chronos-violet bg-chronos-elevated"
                      : "border-chronos-border bg-chronos-card hover:border-[#3F3F46]"
                  )}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-[10px] text-chronos-cyan">{ag.code} · {ag.role}</span>
                    <Bot className={cn("h-3.5 w-3.5", active ? "text-chronos-violet" : "text-chronos-muted")} />
                  </div>
                  <div className="text-sm font-display font-bold tracking-[-0.02em] text-chronos-text">
                    {ag.name}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-chronos-border bg-[#111114] p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.16em] text-chronos-cyan mb-2">
                <Cpu className="h-3.5 w-3.5" /> {selectedAgent.code} Contract
              </div>
              <h3 className="text-2xl font-display font-extrabold tracking-[-0.03em] text-chronos-text">
                {selectedAgent.name}
              </h3>
              <dl className="mt-6 space-y-4 text-xs">
                <div className="border-b border-chronos-border pb-3">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-chronos-muted">Inputs</dt>
                  <dd className="mt-1 text-sm font-light text-chronos-text-secondary">{selectedAgent.inputs}</dd>
                </div>
                <div className="border-b border-chronos-border pb-3">
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-chronos-muted">Deterministic Tools</dt>
                  <dd className="mt-1 font-mono text-chronos-text">{selectedAgent.tools}</dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-wider text-chronos-muted">Typed Output</dt>
                  <dd className="mt-1 text-sm font-light text-chronos-text-secondary">{selectedAgent.outputs}</dd>
                </div>
              </dl>
            </div>
            <Link
              href="/app/agents"
              className="mt-8 inline-flex items-center justify-between rounded-lg border border-chronos-border bg-chronos-card hover:border-chronos-violet px-4 py-2.5 text-xs font-mono text-chronos-text transition"
            >
              Open Agent Control Center <ArrowRight className="h-3.5 w-3.5 text-chronos-violet" />
            </Link>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* EVIDENCE & TRUST + EVALUATION AXES                                */}
      {/* ================================================================= */}
      <section className="py-20 border-t border-chronos-border bg-chronos-secondary/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-chronos-border bg-chronos-card p-7">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-[#22C55E] mb-3">
              <ShieldCheck className="h-3.5 w-3.5" /> Evidence &amp; Trust
            </div>
            <h3 className="text-2xl sm:text-3xl font-display font-extrabold tracking-[-0.03em]">
              Conclusions require proof.
            </h3>
            <p className="mt-2 text-sm font-light text-chronos-text-secondary">
              Every extracted claim retains its source commit, file, test, and verification state.
            </p>
            <div className="mt-6 rounded-xl border border-chronos-border bg-chronos-bg p-4 space-y-3 font-mono text-xs">
              <div className="text-chronos-text leading-relaxed">
                &ldquo;retry_payment was introduced to handle transient gateway failures.&rdquo;
              </div>
              <div className="flex flex-wrap gap-1.5 text-[10px] text-chronos-text-secondary">
                <span className="rounded bg-chronos-elevated px-2 py-0.5 border border-chronos-border">commit SHA</span>
                <span className="rounded bg-chronos-elevated px-2 py-0.5 border border-chronos-border">payment_service.py</span>
                <span className="rounded bg-chronos-elevated px-2 py-0.5 border border-chronos-border">test_payment_service.py</span>
                <span className="rounded bg-chronos-elevated px-2 py-0.5 border border-chronos-border">INC-104</span>
              </div>
              <div className="pt-2.5 border-t border-chronos-border flex items-center justify-between text-[11px]">
                <span className="text-chronos-muted">Verification</span>
                <span className="text-chronos-cyan">historically_supported</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-chronos-border bg-chronos-card p-7">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.16em] text-chronos-cyan mb-3">
              <Eye className="h-3.5 w-3.5" /> Evaluation Axes
            </div>
            <h3 className="text-2xl sm:text-3xl font-display font-extrabold tracking-[-0.03em]">
              Built to be measured honestly.
            </h3>
            <p className="mt-2 text-sm font-light text-chronos-text-secondary">
              No invented benchmark numbers. Six reproducible evaluation dimensions guide research validation.
            </p>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {[
                "Historical retrieval accuracy",
                "Evidence precision",
                "Counterfactual reproducibility",
                "Invariant discovery precision",
                "Decision health detection",
                "Unsupported causal claim rate",
              ].map((dim) => (
                <div key={dim} className="rounded-lg border border-chronos-border bg-chronos-bg px-3 py-2.5 text-chronos-text-secondary flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-chronos-violet shrink-0" />
                  <span>{dim}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* FINAL CTA                                                         */}
      {/* ================================================================= */}
      <section className="relative py-28 overflow-hidden chronos-grid-bg border-t border-chronos-border">
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-72 opacity-20 blur-3xl"
          style={{ background: "radial-gradient(ellipse at center, #8B5CF6, #38BDF8 45%, transparent 72%)" }}
        />
        <div className="relative mx-auto max-w-4xl px-4 text-center">
          <h2 className="text-4xl sm:text-6xl font-display font-extrabold tracking-[-0.045em] leading-[0.98]">
            Understand the past.
            <br />
            <span className="chronos-text-gradient">Test the alternative.</span>
          </h2>
          <p className="mt-5 text-[15px] font-light text-chronos-text-secondary max-w-lg mx-auto">
            Connect a GitHub or local Git repository and uncover the engineering intelligence inside your codebase.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/app"
              className="inline-flex items-center gap-2 rounded-lg bg-chronos-violet hover:bg-[#7C3AED] text-white text-sm font-medium px-6 py-3 transition shadow-[0_10px_30px_-10px_rgba(139,92,246,0.65)]"
            >
              Launch Workspace <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/docs"
              className="inline-flex items-center gap-2 rounded-lg border border-chronos-border bg-chronos-card hover:bg-chronos-elevated text-chronos-text text-sm font-medium px-6 py-3 transition"
            >
              Read Documentation
            </Link>
          </div>
        </div>
      </section>

      <MarketingFooter />
    </div>
  );
}
