"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, FlaskConical } from "lucide-react";
import { EmptyState, LoadingSkeleton, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { chronosApi } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace";
import { formatShortDate } from "@/lib/utils";
import type { ExperimentRecord } from "@/types/chronos";

export default function ExperimentsHistoryPage() {
  const { selectedRepoId } = useWorkspace();
  const [items, setItems] = useState<ExperimentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    chronosApi
      .listExperiments(selectedRepoId || undefined)
      .then(setItems)
      .finally(() => setLoading(false));
  }, [selectedRepoId]);

  return (
    <div>
      <PageHeader
        title="Experiment History"
        subtitle="Audit previous counterfactual experiments, execution modes, and verification statuses."
        actions={
          <Link
            href="/app/counterfactual-lab"
            className="inline-flex items-center gap-1.5 rounded-lg bg-chronos-violet hover:bg-[#7C3AED] px-4 py-2 text-xs font-medium text-white"
          >
            <FlaskConical className="h-3.5 w-3.5" /> New Experiment
          </Link>
        }
      />

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No counterfactual experiments recorded"
          description="Generate and approve an experiment inside the Counterfactual Laboratory to see results here."
        />
      ) : (
        <div className="rounded-xl border border-chronos-border bg-chronos-card overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[760px]">
            <thead className="border-b border-chronos-border bg-chronos-secondary text-[10px] font-mono uppercase text-chronos-muted">
              <tr>
                <th className="px-4 py-3">Experiment</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-chronos-border/50">
              {items.map((exp) => (
                <tr key={exp.id} className="hover:bg-chronos-elevated/40">
                  <td className="px-4 py-3 font-medium text-chronos-text">{exp.title}</td>
                  <td className="px-4 py-3 font-mono text-chronos-cyan">{exp.experiment_type}</td>
                  <td className="px-4 py-3 font-mono text-chronos-text-secondary">
                    {exp.target_function || exp.target_file || (exp.target_commit || "").slice(0, 8)}
                  </td>
                  <td className="px-4 py-3 font-mono text-chronos-muted">{exp.execution_mode}</td>
                  <td className="px-4 py-3"><StatusBadge status={exp.status} /></td>
                  <td className="px-4 py-3 font-mono text-chronos-muted">{formatShortDate(exp.created_at)}</td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/app/counterfactual-lab?exp=${exp.id}`}
                      className="inline-flex items-center gap-1 font-mono text-chronos-violet hover:underline"
                    >
                      Open <ArrowRight className="h-3 w-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
