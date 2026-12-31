"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { FlaskConical, Radar } from "lucide-react";
import { ConfidenceIndicator, EmptyState, LoadingSkeleton, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { chronosApi } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace";
import type { InvariantRecord } from "@/types/chronos";

export default function InvariantsPage() {
  const { selectedRepoId, repoVersion } = useWorkspace();
  const [items, setItems] = useState<InvariantRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    chronosApi
      .listInvariants(selectedRepoId || undefined)
      .then(setItems)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [selectedRepoId, repoVersion]);

  const setReview = async (id: string, state: string) => {
    const updated = await chronosApi.updateInvariantReview(id, state);
    setItems((curr) => curr.map((i) => (i.id === id ? updated : i)));
  };

  return (
    <div>
      <PageHeader
        title="Hidden Invariant Discovery"
        subtitle="Discover candidate undocumented engineering rules from co-change patterns and counterexamples. Correlations are never automatically enforced."
      />

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No candidate co-change invariants discovered"
          description="Repositories with multiple commits modifying shared file pairs will surface candidate rules here."
        />
      ) : (
        <div className="space-y-4">
          {items.map((inv) => (
            <div key={inv.id} className="rounded-xl border border-chronos-border bg-chronos-card p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-chronos-violet">
                      <Radar className="h-3.5 w-3.5" /> {inv.pattern_type}
                    </span>
                    <StatusBadge status={inv.verification_status} />
                    <span className="rounded border border-chronos-border bg-chronos-bg px-2 py-0.5 text-[10px] font-mono text-chronos-muted">
                      Review: {inv.review_state}
                    </span>
                  </div>
                  <h2 className="text-base font-semibold text-chronos-text">{inv.proposed_rule}</h2>
                  <p className="text-xs text-chronos-text-secondary">{inv.rationale}</p>
                </div>
                <ConfidenceIndicator value={inv.confidence} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-chronos-border bg-chronos-bg p-3">
                  <div className="text-[10px] font-mono uppercase text-chronos-muted mb-1.5">
                    Supporting Files &amp; Co-Change Commits ({inv.support_count})
                  </div>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {inv.supporting_files.map((fp) => (
                      <span key={fp} className="rounded bg-chronos-elevated px-2 py-0.5 font-mono text-[11px] text-chronos-cyan">{fp}</span>
                    ))}
                  </div>
                  <div className="font-mono text-[11px] text-chronos-muted">
                    Commits: {inv.supporting_commits.join(", ")}
                  </div>
                </div>

                <div className="rounded-lg border border-chronos-border bg-chronos-bg p-3">
                  <div className="text-[10px] font-mono uppercase text-chronos-muted mb-1.5">
                    Counterexamples ({inv.counterexamples.length})
                  </div>
                  {inv.counterexamples.length === 0 ? (
                    <p className="text-[11px] text-[#22C55E]">No solo-change counterexamples observed in history.</p>
                  ) : (
                    <ul className="space-y-1 text-[11px] font-mono text-[#F59E0B]">
                      {inv.counterexamples.slice(0, 3).map((ce, i) => (
                        <li key={i}>{ce.commit}: only changed {ce.only_changed}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-chronos-border">
                <span className="text-[11px] text-chronos-muted font-mono">
                  Suggested test: {inv.suggested_test}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setReview(inv.id, "under_review")}
                    className="rounded-lg border border-chronos-border bg-chronos-bg hover:border-chronos-violet px-3 py-1.5 text-xs text-chronos-text-secondary transition"
                  >
                    Mark for Review
                  </button>
                  <button
                    onClick={() => setReview(inv.id, "dismissed")}
                    className="rounded-lg border border-chronos-border bg-chronos-bg hover:text-[#EF4444] px-3 py-1.5 text-xs text-chronos-muted transition"
                  >
                    Dismiss
                  </button>
                  <Link
                    href="/app/counterfactual-lab"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-chronos-violet/15 border border-chronos-violet/35 px-3 py-1.5 text-xs text-chronos-text hover:bg-chronos-violet/25 transition"
                  >
                    <FlaskConical className="h-3.5 w-3.5" /> Run Experiment
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
