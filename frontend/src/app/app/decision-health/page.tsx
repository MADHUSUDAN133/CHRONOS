"use client";

import React, { useEffect, useState } from "react";
import { Activity, Info } from "lucide-react";
import { EmptyState, LoadingSkeleton, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { chronosApi } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace";
import { cn, formatShortDate } from "@/lib/utils";
import type { DecisionHealthRecord } from "@/types/chronos";

export default function DecisionHealthPage() {
  const { selectedRepoId, repoVersion } = useWorkspace();
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [items, setItems] = useState<DecisionHealthRecord[]>([]);
  const [selected, setSelected] = useState<DecisionHealthRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    chronosApi
      .listDecisionHealth(selectedRepoId || undefined)
      .then((res) => {
        setSummary(res.summary);
        setItems(res.items);
        setSelected(res.items[0] || null);
      })
      .finally(() => setLoading(false));
  }, [selectedRepoId, repoVersion]);

  return (
    <div>
      <PageHeader
        title="Decision Health Monitor"
        subtitle="Detect architectural decisions whose original validity assumptions may no longer hold. Age alone is never a penalty."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        {[
          { label: "Decisions Analyzed", value: summary.total || 0, color: "#38BDF8" },
          { label: "Healthy Decisions", value: summary.healthy || 0, color: "#22C55E" },
          { label: "Review Recommended", value: summary.review_recommended || 0, color: "#F59E0B" },
          { label: "Potentially Outdated", value: summary.potentially_outdated || 0, color: "#EF4444" },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-chronos-border bg-chronos-card p-4">
            <div className="text-xs text-chronos-muted">{kpi.label}</div>
            <div className="mt-2 text-2xl font-mono font-semibold" style={{ color: kpi.color }}>
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : items.length === 0 ? (
        <EmptyState title="No decisions evaluated yet" description="Connect and analyze a repository to evaluate engineering decision health." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-xl border border-chronos-border bg-chronos-card overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[560px]">
              <thead className="border-b border-chronos-border bg-chronos-secondary text-[10px] font-mono uppercase tracking-wider text-chronos-muted">
                <tr>
                  <th className="px-4 py-2.5">Decision</th>
                  <th className="px-3 py-2.5">Original Date</th>
                  <th className="px-3 py-2.5">Health</th>
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-chronos-border/50">
                {items.map((h) => (
                  <tr
                    key={h.id}
                    onClick={() => setSelected(h)}
                    className={cn(
                      "cursor-pointer transition",
                      selected?.id === h.id ? "bg-chronos-violet/15" : "hover:bg-chronos-elevated/40"
                    )}
                  >
                    <td className="px-4 py-3 font-medium text-chronos-text max-w-[260px] truncate">{h.decision_title}</td>
                    <td className="px-3 py-3 font-mono text-chronos-muted">{formatShortDate(h.original_date)}</td>
                    <td className="px-3 py-3 font-mono font-semibold text-chronos-text">{h.health_score}/100</td>
                    <td className="px-3 py-3"><StatusBadge status={h.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-5 rounded-xl border border-chronos-border bg-chronos-card p-5 h-fit">
            {selected && (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <StatusBadge status={selected.status} />
                    <span className="font-mono text-lg font-semibold text-chronos-text">{selected.health_score}/100</span>
                  </div>
                  <h2 className="text-base font-semibold text-chronos-text">{selected.decision_title}</h2>
                  <p className="mt-1 text-xs text-chronos-cyan">{selected.recommended_action}</p>
                </div>

                <div className="rounded-lg border border-chronos-border bg-chronos-bg p-3 text-[11px] font-mono text-chronos-muted flex items-start gap-2">
                  <Info className="h-3.5 w-3.5 text-chronos-cyan shrink-0 mt-0.5" />
                  <span>{selected.formula_explanation}</span>
                </div>

                <div className="space-y-3">
                  {selected.factors.map((f) => {
                    const color = f.status === "ok" ? "#22C55E" : f.status === "warning" ? "#F59E0B" : f.status === "critical" ? "#EF4444" : "#71717A";
                    return (
                      <div key={f.factor} className="rounded-lg border border-chronos-border bg-chronos-bg p-3">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-medium text-chronos-text">{f.label}</span>
                          <span className="font-mono" style={{ color }}>{f.score}/100 (×{f.weight})</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-chronos-elevated overflow-hidden mb-2">
                          <div className="h-full rounded-full" style={{ width: `${f.score}%`, backgroundColor: color }} />
                        </div>
                        <p className="text-[11px] text-chronos-text-secondary">{f.details}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
