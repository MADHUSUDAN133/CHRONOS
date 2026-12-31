"use client";

import React, { useEffect, useState } from "react";
import { Download, FileText, Plus } from "lucide-react";
import { EmptyState, LoadingSkeleton, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { chronosApi } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace";
import { cn, formatShortDate } from "@/lib/utils";
import type { ReportRecord } from "@/types/chronos";

export default function ReportsPage() {
  const { selectedRepoId } = useWorkspace();
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [selected, setSelected] = useState<ReportRecord | null>(null);
  const [reportType, setReportType] = useState("repository_analysis");
  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    chronosApi
      .listReports(selectedRepoId || undefined)
      .then((list) => {
        setReports(list);
        if (!selected && list[0]) setSelected(list[0]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [selectedRepoId]);

  const handleGenerate = async () => {
    if (!selectedRepoId) return;
    setGenerating(true);
    try {
      const rep = await chronosApi.generateReport({ repo_id: selectedRepoId, report_type: reportType });
      setReports((curr) => [rep, ...curr]);
      setSelected(rep);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Reports Center"
        subtitle="Generate and download real Markdown and PDF engineering intelligence reports."
        actions={
          <div className="flex items-center gap-2">
            <select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="rounded-lg border border-chronos-border bg-chronos-card px-3 py-2 text-xs text-chronos-text focus:border-chronos-violet focus:outline-none"
            >
              <option value="repository_analysis">Repository Historical Analysis</option>
              <option value="engineering_decisions">Engineering Decision Report</option>
              <option value="hidden_invariants">Hidden Invariant Report</option>
              <option value="decision_health">Decision Health Report</option>
            </select>
            <button
              onClick={handleGenerate}
              disabled={!selectedRepoId || generating}
              className="inline-flex items-center gap-1.5 rounded-lg bg-chronos-violet hover:bg-[#7C3AED] px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" /> {generating ? "Generating…" : "Generate Report"}
            </button>
          </div>
        }
      />

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : reports.length === 0 ? (
        <EmptyState
          title="No reports generated yet"
          description="Select a report type above and click Generate Report to create real downloadable Markdown & PDF artifacts."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-2">
            {reports.map((r) => (
              <button
                key={r.id}
                onClick={() => setSelected(r)}
                className={cn(
                  "w-full text-left rounded-xl border p-4 transition",
                  selected?.id === r.id ? "border-chronos-violet bg-chronos-elevated" : "border-chronos-border bg-chronos-card"
                )}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <FileText className="h-4 w-4 text-chronos-cyan" />
                  <StatusBadge status={r.status} />
                </div>
                <div className="text-sm font-medium text-chronos-text">{r.title}</div>
                <div className="mt-1 text-[11px] font-mono text-chronos-muted">{formatShortDate(r.created_at)}</div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 rounded-xl border border-chronos-border bg-chronos-card overflow-hidden">
            {selected && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-chronos-border px-5 py-3 bg-chronos-secondary">
                  <span className="text-sm font-semibold text-chronos-text">{selected.title}</span>
                  <div className="flex items-center gap-2">
                    <a
                      href={chronosApi.reportDownloadUrl(selected.id, "markdown")}
                      className="inline-flex items-center gap-1 rounded-lg border border-chronos-border bg-chronos-card hover:border-chronos-cyan px-3 py-1.5 text-xs font-mono text-chronos-text"
                    >
                      <Download className="h-3.5 w-3.5" /> Markdown
                    </a>
                    {selected.format_available.includes("pdf") && (
                      <a
                        href={chronosApi.reportDownloadUrl(selected.id, "pdf")}
                        className="inline-flex items-center gap-1 rounded-lg bg-chronos-violet hover:bg-[#7C3AED] px-3 py-1.5 text-xs font-mono text-white"
                      >
                        <Download className="h-3.5 w-3.5" /> PDF
                      </a>
                    )}
                  </div>
                </div>
                <pre className="p-5 text-xs font-mono text-chronos-text-secondary whitespace-pre-wrap leading-relaxed max-h-[580px] overflow-y-auto">
                  {selected.markdown_content}
                </pre>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
