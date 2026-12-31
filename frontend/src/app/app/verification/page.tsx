"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, ShieldAlert, ShieldCheck, XCircle } from "lucide-react";
import { EmptyState, LoadingSkeleton, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { chronosApi } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import type { VerificationRecord } from "@/types/chronos";

export default function VerificationPage() {
  const { selectedRepoId, repoVersion } = useWorkspace();
  const [statusFilter, setStatusFilter] = useState("all");
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [items, setItems] = useState<VerificationRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    chronosApi
      .listVerifications({ repoId: selectedRepoId || undefined, status: statusFilter })
      .then((res) => {
        setSummary(res.summary);
        setItems(res.items);
      })
      .finally(() => setLoading(false));
  }, [selectedRepoId, statusFilter, repoVersion]);

  return (
    <div>
      <PageHeader
        title="Adversarial Verification Center"
        subtitle="Audit how CHRONOS challenges its own AI conclusions against commit SHAs, HEAD AST symbols, and counterexamples."
      />

      <div className="flex flex-wrap gap-2 mb-5">
        {[
          { id: "all", label: `All (${summary.total || 0})` },
          { id: "historically_supported", label: `Historically Supported (${summary.historically_supported || 0})` },
          { id: "partially_supported", label: `Partially Supported (${summary.partially_supported || 0})` },
          { id: "contradicted", label: `Contradicted (${summary.contradicted || 0})` },
          { id: "unverified", label: `Unverified (${summary.unverified || 0})` },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setStatusFilter(f.id)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-mono transition",
              statusFilter === f.id
                ? "border-chronos-violet bg-chronos-violet/15 text-chronos-text"
                : "border-chronos-border bg-chronos-card text-chronos-muted hover:text-chronos-text"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : items.length === 0 ? (
        <EmptyState title="No verification records found" description="Analyze a repository to run adversarial claim checks." />
      ) : (
        <div className="space-y-4">
          {items.map((v) => {
            const delta = Math.round((v.adjusted_confidence - v.initial_confidence) * 100);
            return (
              <div key={v.id} className="rounded-xl border border-chronos-border bg-chronos-card p-5 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-chronos-cyan" />
                      <span className="font-mono text-[11px] uppercase text-chronos-muted">
                        {v.target_type} · {v.claim_type}
                      </span>
                      <StatusBadge status={v.status} />
                    </div>
                    <h2 className="text-sm font-semibold text-chronos-text">{v.original_claim}</h2>
                  </div>
                  <div className="font-mono text-xs shrink-0 text-right">
                    <div className="text-chronos-muted">Confidence</div>
                    <div className="mt-0.5 text-chronos-text">
                      {Math.round(v.initial_confidence * 100)}% →{" "}
                      <span className={delta < 0 ? "text-[#F59E0B]" : "text-[#22C55E]"}>
                        {Math.round(v.adjusted_confidence * 100)}%
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                  {v.checks.map((ck, idx) => (
                    <div key={idx} className="rounded-lg border border-chronos-border bg-chronos-bg px-3 py-2 text-[11px] flex items-start gap-2">
                      {ck.passed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E] shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-[#F59E0B] shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="font-mono text-chronos-text">{ck.check}</div>
                        <div className="text-chronos-muted mt-0.5">{ck.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>

                {(v.contradictory_evidence.length > 0 || v.missing_evidence.length > 0) && (
                  <div className="rounded-lg border border-[#F59E0B]/25 bg-[#F59E0B]/5 px-3 py-2 text-[11px] text-[#F59E0B] flex items-start gap-2">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>{[...v.contradictory_evidence, ...v.missing_evidence].join(" · ")}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
