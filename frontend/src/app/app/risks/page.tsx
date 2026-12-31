"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { ErrorState, LoadingSkeleton, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { chronosApi } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import type { RiskRecord } from "@/types/chronos";

export default function RisksPage() {
  const { selectedRepoId } = useWorkspace();
  const [risks, setRisks] = useState<RiskRecord[]>([]);
  const [active, setActive] = useState<RiskRecord | null>(null);
  const [filesText, setFilesText] = useState("payment_service.py");
  const [description, setDescription] = useState("Modify retry_payment backoff and currency normalization logic.");
  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    chronosApi
      .listRisks(selectedRepoId || undefined)
      .then((list) => {
        setRisks(list);
        setActive(list[0] || null);
      })
      .finally(() => setLoading(false));
  }, [selectedRepoId]);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRepoId) return;
    setRunning(true);
    setError(null);
    try {
      const res = await chronosApi.analyzeRisk({
        repo_id: selectedRepoId,
        target_files: filesText.split(",").map((s) => s.trim()).filter(Boolean),
        description,
      });
      setRisks((curr) => [res, ...curr]);
      setActive(res);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Future Risk Intelligence"
        subtitle="Generate evidence-grounded regression risk hypotheses based on historical bugs, invariants, and dependency fan-in."
      />

      {error && <div className="mb-4"><ErrorState message={error} /></div>}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-4 space-y-4">
          <form onSubmit={handleAnalyze} className="rounded-xl border border-chronos-border bg-chronos-card p-5 space-y-3.5">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-chronos-cyan">
              <ShieldAlert className="h-4 w-4" /> Analyze Proposed Change
            </div>
            <div>
              <label className="block text-[11px] font-mono text-chronos-muted mb-1">Target Files (comma-separated)</label>
              <input
                value={filesText}
                onChange={(e) => setFilesText(e.target.value)}
                placeholder="payment_service.py, ledger_service.py"
                className="w-full rounded-lg border border-chronos-border bg-chronos-bg px-3 py-2 text-xs font-mono text-chronos-text focus:border-chronos-violet focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono text-chronos-muted mb-1">Proposed Change Description</label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-chronos-border bg-chronos-bg px-3 py-2 text-xs text-chronos-text focus:border-chronos-violet focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={!selectedRepoId || running}
              className="w-full rounded-lg bg-chronos-violet hover:bg-[#7C3AED] text-white text-xs font-medium py-2.5 disabled:opacity-50 transition"
            >
              {running ? "Analyzing Risk…" : "Analyze Change Risk"}
            </button>
          </form>

          <div className="rounded-xl border border-chronos-border bg-chronos-card p-4 space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-chronos-muted">History ({risks.length})</div>
            {loading ? (
              <LoadingSkeleton rows={2} />
            ) : (
              risks.map((rk) => (
                <button
                  key={rk.id}
                  onClick={() => setActive(rk)}
                  className={cn(
                    "w-full text-left rounded-lg border p-2.5 transition",
                    active?.id === rk.id ? "border-chronos-violet bg-chronos-elevated" : "border-chronos-border bg-chronos-bg"
                  )}
                >
                  <div className="text-xs font-medium text-chronos-text line-clamp-1">{rk.description}</div>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-[10px] font-mono text-chronos-muted">index {rk.score}/100</span>
                    <StatusBadge status={rk.overall_level} />
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="xl:col-span-8">
          {!active ? (
            <div className="rounded-xl border border-dashed border-chronos-border bg-chronos-card/50 p-12 text-center text-xs text-chronos-muted">
              Submit a proposed change to inspect historical bug overlap, invariant exposure, and recommended regression tests.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-chronos-border bg-chronos-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                  <StatusBadge status={active.overall_level} />
                  <span className="font-mono text-xl font-semibold text-chronos-text">Risk Index: {active.score}/100</span>
                </div>
                <p className="text-sm text-chronos-text">{active.description}</p>
                <p className="mt-2 text-[11px] font-mono text-chronos-muted">{active.score_formula}</p>
              </div>

              <div className="rounded-xl border border-chronos-border bg-chronos-card p-5 space-y-3">
                <h3 className="text-xs font-mono uppercase tracking-wider text-chronos-muted">Factor Breakdown</h3>
                {active.factors.map((f) => (
                  <div key={f.factor}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-chronos-text">{f.label}</span>
                      <span className="font-mono text-chronos-cyan">{f.score}/100 (×{f.weight})</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-chronos-elevated overflow-hidden mb-1">
                      <div className="h-full rounded-full bg-chronos-violet" style={{ width: `${f.score}%` }} />
                    </div>
                    <p className="text-[11px] text-chronos-muted">{f.details}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-chronos-border bg-chronos-card p-5">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-[#22C55E] mb-2.5">Recommended Regression Tests</h3>
                  <ul className="space-y-1.5 text-xs font-mono text-chronos-text-secondary">
                    {active.recommended_tests.map((t, i) => (
                      <li key={i} className="rounded bg-chronos-bg border border-chronos-border px-2.5 py-1.5">{t}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-chronos-border bg-chronos-card p-5">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-[#F59E0B] mb-2.5 flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5" /> Uncertainties
                  </h3>
                  <ul className="space-y-1.5 text-xs text-chronos-text-secondary list-disc pl-4">
                    {active.uncertainties.map((u, i) => <li key={i}>{u}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
