"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Bot,
  Bug,
  FlaskConical,
  GitBranch,
  GitCommit,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ConfidenceIndicator,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  StatusBadge,
} from "@/components/ui/Primitives";
import { chronosApi } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace";
import { formatShortDate } from "@/lib/utils";
import type { OverviewResponse } from "@/types/chronos";

function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  accent,
  bars,
}: {
  label: string;
  value: number;
  sub: string;
  icon: React.ElementType;
  accent: string;
  bars: number[];
}) {
  const data = bars.map((v, i) => ({ i, v }));
  return (
    <div className="rounded-xl border border-chronos-border bg-chronos-card p-4 flex flex-col justify-between min-h-[118px]">
      <div className="flex items-center justify-between text-xs text-chronos-text-secondary">
        <span className="flex items-center gap-1.5">
          <Icon className="h-3.5 w-3.5" style={{ color: accent }} />
          {label}
        </span>
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <div className="text-2xl font-semibold tracking-tight text-chronos-text font-mono">
            {value.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] font-mono text-chronos-muted">{sub}</div>
        </div>
        <div className="h-10 w-20 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <Bar dataKey="v" fill={accent} radius={[2, 2, 0, 0]} opacity={0.85} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

export default function OverviewPage() {
  const { selectedRepoId, repositories, repoVersion, refreshRepositories } = useWorkspace();
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [reanalyzing, setReanalyzing] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await chronosApi.overview(selectedRepoId || undefined);
      setData(res);
    } catch (e: any) {
      setError(e.message || "Failed to load overview.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [selectedRepoId, repoVersion]);

  const handleRunAnalysis = async () => {
    if (!selectedRepoId) return;
    setReanalyzing(true);
    try {
      await chronosApi.reanalyzeRepository(selectedRepoId);
      await refreshRepositories();
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setReanalyzing(false);
    }
  };

  const filteredFindings = useMemo(() => {
    const items = data?.recent_findings || [];
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (f) => f.title.toLowerCase().includes(q) || f.repository.toLowerCase().includes(q) || f.type.toLowerCase().includes(q)
    );
  }, [data, search]);

  if (loading && !data) return <LoadingSkeleton rows={6} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data || repositories.length === 0) {
    return (
      <EmptyState
        title="No repositories connected yet"
        description="Connect a public GitHub repository or a local Git repository to start extracting commits, decisions, bugs, invariants, and knowledge graphs."
        action={
          <Link
            href="/app/repositories"
            className="inline-flex items-center gap-1.5 rounded-lg bg-chronos-violet hover:bg-[#7C3AED] px-4 py-2 text-xs font-medium text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Add Repository
          </Link>
        }
      />
    );
  }

  const m = data.metrics;
  const timelineBars = data.activity_timeline.slice(-8).map((d) => Math.max(1, d.commits));
  const bugBars = data.activity_timeline.slice(-8).map((d) => Math.max(0.2, d.bugfixes));
  const decBars = data.activity_timeline.slice(-8).map((d) => Math.max(0.2, d.decisions));
  const fallbackBars = [1, 2, 1, 3, 2, 4, 2, 3];

  const hd = data.decision_health_distribution || {};
  const hdTotal = Object.values(hd).reduce((a, b) => a + b, 0) || 1;

  return (
    <div>
      <PageHeader
        title="Engineering Intelligence"
        subtitle="Understand the evolution, decisions and potential risks inside your repositories."
        actions={
          <>
            <button
              onClick={handleRunAnalysis}
              disabled={!selectedRepoId || reanalyzing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-chronos-border bg-chronos-card hover:bg-chronos-elevated px-3.5 py-2 text-xs font-medium text-chronos-text disabled:opacity-50 transition"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${reanalyzing ? "animate-spin" : ""}`} />
              {reanalyzing ? "Analyzing…" : "Run Analysis"}
            </button>
            <Link
              href="/app/repositories"
              className="inline-flex items-center gap-1.5 rounded-lg bg-chronos-violet hover:bg-[#7C3AED] px-3.5 py-2 text-xs font-medium text-white transition"
            >
              <Plus className="h-3.5 w-3.5" /> Add Repository
            </Link>
          </>
        }
      />

      {/* KPI Row (Ref 1 inspired with inline bar sparklines) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <KpiCard
          label="Commits Analyzed"
          value={m.commits_analyzed}
          sub={`${m.connected_repositories} connected repo(s)`}
          icon={GitCommit}
          accent="#38BDF8"
          bars={timelineBars.length ? timelineBars : fallbackBars}
        />
        <KpiCard
          label="Engineering Decisions"
          value={m.engineering_decisions}
          sub={`${m.outdated_decisions} flagged outdated`}
          icon={ShieldCheck}
          accent="#8B5CF6"
          bars={decBars.length ? decBars : fallbackBars}
        />
        <KpiCard
          label="Historical Bugs"
          value={m.historical_bugs}
          sub={`${m.hidden_invariants} candidate invariants`}
          icon={Bug}
          accent="#EF4444"
          bars={bugBars.length ? bugBars : fallbackBars}
        />
        <KpiCard
          label="Verified Findings"
          value={m.verified_findings}
          sub={`of ${m.total_verifications} audited · ${m.experiments_executed} exp.`}
          icon={FlaskConical}
          accent="#22C55E"
          bars={fallbackBars.map((v, i) => (i === 7 ? Math.max(1, m.verified_findings) : v))}
        />
      </div>

      {/* Main Analytics Chart + Decision Health */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-5">
        <div className="lg:col-span-8 rounded-xl border border-chronos-border bg-chronos-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-chronos-text">Repository Activity Timeline</h2>
              <p className="text-xs text-chronos-muted">Real commit, bug-fix, and decision history grouped by date</p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-mono text-chronos-text-secondary">
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-[#38BDF8]" /> Commits</span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-[#8B5CF6]" /> Decisions</span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-[#EF4444]" /> Bugfixes</span>
            </div>
          </div>
          <div className="h-[270px] w-full">
            {data.activity_timeline.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.activity_timeline} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gCommits" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="gDecisions" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272A" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: "#71717A", fontSize: 10 }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: "#71717A", fontSize: 10 }} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#111114", border: "1px solid #27272A", borderRadius: 8, fontSize: 12 }}
                    labelStyle={{ color: "#F4F4F5" }}
                  />
                  <Area type="monotone" dataKey="commits" stroke="#38BDF8" strokeWidth={2} fill="url(#gCommits)" />
                  <Area type="monotone" dataKey="decisions" stroke="#8B5CF6" strokeWidth={2} fill="url(#gDecisions)" />
                  <Area type="monotone" dataKey="bugfixes" stroke="#EF4444" strokeWidth={1.8} fill="transparent" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-chronos-muted">
                No commit timeline data available.
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl border border-chronos-border bg-chronos-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-chronos-text">Decision Health Overview</h2>
              <Activity className="h-4 w-4 text-chronos-violet" />
            </div>
            <div className="space-y-3.5">
              {[
                { key: "healthy", label: "Healthy", color: "#22C55E" },
                { key: "review_recommended", label: "Review Recommended", color: "#F59E0B" },
                { key: "potentially_outdated", label: "Potentially Outdated", color: "#EF4444" },
                { key: "insufficient_evidence", label: "Insufficient Evidence", color: "#71717A" },
              ].map((row) => {
                const count = hd[row.key] || 0;
                const pct = Math.round((count / hdTotal) * 100);
                return (
                  <div key={row.key}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-chronos-text-secondary">{row.label}</span>
                      <span className="font-mono text-chronos-text">{count} ({pct}%)</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-chronos-elevated overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: row.color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-chronos-border">
            <div className="text-[11px] font-mono uppercase tracking-wider text-chronos-muted mb-2.5">
              Agent Pipeline Snapshot
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono">
              {Object.entries(data.agent_activity || {}).slice(0, 6).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between rounded bg-chronos-bg border border-chronos-border px-2 py-1">
                  <span className="truncate text-chronos-text-secondary">{k.split("_")[0]}</span>
                  <span className={v.status === "completed" ? "text-[#22C55E]" : v.status === "error" ? "text-[#EF4444]" : "text-chronos-muted"}>
                    {v.status === "completed" ? "ok" : v.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Knowledge Distribution + Recent Experiments */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-5">
        <div className="lg:col-span-5 rounded-xl border border-chronos-border bg-chronos-card p-5">
          <h2 className="text-sm font-semibold text-chronos-text mb-1">Knowledge Distribution</h2>
          <p className="text-xs text-chronos-muted mb-4">Indexed entities across the active repository</p>
          <div className="h-[190px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.knowledge_distribution} layout="vertical" margin={{ left: 10, right: 16 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" tick={{ fill: "#A1A1AA", fontSize: 11 }} width={86} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: "#111114", border: "1px solid #27272A", borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="count" fill="#8B5CF6" radius={[0, 4, 4, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-chronos-border bg-chronos-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-chronos-text">Recent Counterfactual Experiments</h2>
              <p className="text-xs text-chronos-muted">Isolated alternative-history investigations</p>
            </div>
            <Link href="/app/counterfactual-lab" className="text-xs font-mono text-chronos-cyan hover:underline inline-flex items-center gap-1">
              Open Lab <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {data.recent_experiments.length === 0 ? (
            <div className="rounded-lg border border-dashed border-chronos-border py-8 text-center text-xs text-chronos-muted">
              No counterfactual experiments yet. Launch one from the Counterfactual Lab.
            </div>
          ) : (
            <div className="space-y-2">
              {data.recent_experiments.map((exp) => (
                <Link
                  key={exp.id}
                  href={`/app/counterfactual-lab?exp=${exp.id}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-chronos-border bg-chronos-bg hover:border-chronos-violet/50 px-3.5 py-2.5 transition"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-chronos-text truncate">{exp.title}</div>
                    <div className="text-[11px] font-mono text-chronos-muted mt-0.5">
                      {exp.experiment_type} · {exp.execution_mode}
                    </div>
                  </div>
                  <StatusBadge status={exp.status} />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Evidence-Backed Findings Table (Ref 1 inspired) */}
      <div className="rounded-xl border border-chronos-border bg-chronos-card overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-chronos-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-chronos-text">Recent Evidence-Backed Findings</h2>
            <span className="rounded bg-chronos-elevated px-2 py-0.5 font-mono text-[10px] text-chronos-muted">
              {filteredFindings.length}
            </span>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="h-3.5 w-3.5 text-chronos-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter findings…"
              className="w-full rounded-lg border border-chronos-border bg-chronos-bg pl-8 pr-3 py-1.5 text-xs text-chronos-text placeholder:text-chronos-muted focus:border-chronos-violet focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[740px]">
            <thead>
              <tr className="border-b border-chronos-border bg-chronos-secondary/60 text-[11px] font-mono uppercase tracking-wider text-chronos-muted">
                <th className="px-5 py-2.5 font-medium">Finding</th>
                <th className="px-4 py-2.5 font-medium">Type</th>
                <th className="px-4 py-2.5 font-medium">Repository</th>
                <th className="px-4 py-2.5 font-medium">Evidence</th>
                <th className="px-4 py-2.5 font-medium">Confidence</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-chronos-border/60 text-xs">
              {filteredFindings.map((f) => (
                <tr key={f.id} className="hover:bg-chronos-elevated/40 transition">
                  <td className="px-5 py-3 text-chronos-text font-medium max-w-[340px] truncate">{f.title}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-chronos-cyan">{f.type}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-chronos-text-secondary">
                    <span className="inline-flex items-center gap-1">
                      <GitBranch className="h-3 w-3 text-chronos-muted" /> {f.repository}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-chronos-text-secondary">{f.evidence_count} ref(s)</td>
                  <td className="px-4 py-3"><ConfidenceIndicator value={f.confidence} compact /></td>
                  <td className="px-4 py-3"><StatusBadge status={f.verification_status} /></td>
                  <td className="px-4 py-3 font-mono text-[11px] text-chronos-muted">{formatShortDate(f.timestamp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
