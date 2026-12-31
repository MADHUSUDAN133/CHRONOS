"use client";

import React, { useEffect, useState } from "react";
import { Bug, FileCode2, GitCommit, History, Search, Sparkles } from "lucide-react";
import { ConfidenceIndicator, EmptyState, LoadingSkeleton, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { chronosApi } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace";
import { cn, formatShortDate } from "@/lib/utils";
import type { BugRecord, DecisionRecord } from "@/types/chronos";

export default function MemoryPage() {
  const { selectedRepoId, repoVersion } = useWorkspace();
  const [decisions, setDecisions] = useState<DecisionRecord[]>([]);
  const [bugs, setBugs] = useState<BugRecord[]>([]);
  const [category, setCategory] = useState("all");
  const [provenance, setProvenance] = useState("all");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<{ kind: "decision"; data: DecisionRecord } | { kind: "bug"; data: BugRecord } | null>(null);
  const [queryText, setQueryText] = useState("");
  const [queryAnswer, setQueryAnswer] = useState<{ answer: string; status: string; hits: any[] } | null>(null);
  const [querying, setQuerying] = useState(false);

  useEffect(() => {
    setLoading(true);
    chronosApi
      .listMemory({ repoId: selectedRepoId || undefined, provenance, category })
      .then((res) => {
        setDecisions(res.decisions);
        setBugs(res.bugs);
        if (res.decisions.length > 0) setSelected({ kind: "decision", data: res.decisions[0] });
        else if (res.bugs.length > 0) setSelected({ kind: "bug", data: res.bugs[0] });
        else setSelected(null);
      })
      .finally(() => setLoading(false));
  }, [selectedRepoId, provenance, category, repoVersion]);

  const handleQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryText.trim()) return;
    setQuerying(true);
    try {
      const res = await chronosApi.queryMemory({ repo_id: selectedRepoId || undefined, query: queryText });
      setQueryAnswer({ answer: res.answer, status: res.grounding_status, hits: res.evidence_hits });
    } finally {
      setQuerying(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Historical Memory Explorer"
        subtitle="Query grounded engineering decisions, historical bugs, and provenance evidence."
      />

      {/* Evidence-grounded search prompt */}
      <form onSubmit={handleQuery} className="mb-5 rounded-xl border border-chronos-border bg-chronos-card p-3 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-chronos-cyan absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Ask history: Why was retry_payment introduced? Which bug affected ledger_service?"
            className="w-full rounded-lg border border-chronos-border bg-chronos-bg pl-9 pr-3 py-2 text-sm text-chronos-text placeholder:text-chronos-muted focus:border-chronos-violet focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={querying}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-chronos-violet hover:bg-[#7C3AED] px-4 py-2 text-xs font-medium text-white shrink-0 transition"
        >
          <Sparkles className="h-3.5 w-3.5" /> {querying ? "Searching…" : "Query Evidence"}
        </button>
      </form>

      {queryAnswer && (
        <div className="mb-5 rounded-xl border border-chronos-cyan/30 bg-chronos-cyan/5 p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-chronos-cyan">Grounded Retrieval Result</span>
            <StatusBadge status={queryAnswer.status} />
          </div>
          <p className="text-sm text-chronos-text leading-relaxed">{queryAnswer.answer}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {queryAnswer.hits.slice(0, 5).map((h) => (
              <span key={h.id} className="rounded border border-chronos-border bg-chronos-bg px-2 py-1 text-[11px] font-mono text-chronos-text-secondary">
                {h.category}: {h.title.slice(0, 42)} ({Math.round(h.score * 100)}%)
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 3-pane explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Filters */}
        <div className="lg:col-span-2 rounded-xl border border-chronos-border bg-chronos-card p-3.5 space-y-5 h-fit">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-chronos-muted mb-2">Category</div>
            <div className="space-y-1">
              {[
                { id: "all", label: "All Memories" },
                { id: "decisions", label: "Decisions" },
                { id: "bugs", label: "Historical Bugs" },
              ].map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCategory(c.id)}
                  className={cn(
                    "w-full text-left rounded-lg px-2.5 py-1.5 text-xs transition",
                    category === c.id ? "bg-chronos-violet/15 text-chronos-text" : "text-chronos-text-secondary hover:bg-chronos-elevated"
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-chronos-muted mb-2">Provenance</div>
            <div className="space-y-1">
              {[
                { id: "all", label: "Any Provenance" },
                { id: "explicitly_documented", label: "Documented" },
                { id: "strongly_inferred", label: "Strongly Inferred" },
                { id: "weakly_inferred", label: "Weakly Inferred" },
              ].map((p) => (
                <button
                  key={p.id}
                  onClick={() => setProvenance(p.id)}
                  className={cn(
                    "w-full text-left rounded-lg px-2.5 py-1.5 text-xs transition",
                    provenance === p.id ? "bg-chronos-cyan/15 text-chronos-text" : "text-chronos-text-secondary hover:bg-chronos-elevated"
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Middle List */}
        <div className="lg:col-span-6 space-y-2.5 max-h-[640px] overflow-y-auto pr-1">
          {loading ? (
            <LoadingSkeleton rows={4} />
          ) : decisions.length === 0 && bugs.length === 0 ? (
            <EmptyState title="No historical memories match filters" description="Try broadening your provenance or category filters." />
          ) : (
            <>
              {decisions.map((d) => {
                const active = selected?.kind === "decision" && selected.data.id === d.id;
                return (
                  <button
                    key={d.id}
                    onClick={() => setSelected({ kind: "decision", data: d })}
                    className={cn(
                      "w-full text-left rounded-xl border p-4 transition",
                      active ? "border-chronos-violet bg-chronos-elevated" : "border-chronos-border bg-chronos-card hover:border-[#3F3F46]"
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-chronos-violet">
                        <History className="h-3.5 w-3.5" /> {d.decision_code}
                      </span>
                      <StatusBadge status={d.provenance} />
                    </div>
                    <h3 className="text-sm font-semibold text-chronos-text">{d.decision}</h3>
                    <p className="mt-1 text-xs text-chronos-text-secondary line-clamp-2">{d.reason}</p>
                    <div className="mt-3 flex items-center justify-between text-[11px] font-mono text-chronos-muted">
                      <span>commit {(d.related_commit || "—").slice(0, 8)}</span>
                      <ConfidenceIndicator value={d.confidence} compact />
                    </div>
                  </button>
                );
              })}

              {bugs.map((b) => {
                const active = selected?.kind === "bug" && selected.data.id === b.id;
                return (
                  <button
                    key={b.id}
                    onClick={() => setSelected({ kind: "bug", data: b })}
                    className={cn(
                      "w-full text-left rounded-xl border p-4 transition",
                      active ? "border-[#EF4444]/60 bg-chronos-elevated" : "border-chronos-border bg-chronos-card hover:border-[#3F3F46]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#EF4444]">
                        <Bug className="h-3.5 w-3.5" /> Historical Bug
                      </span>
                      <span className="text-[10px] font-mono text-chronos-muted">{formatShortDate(b.timestamp)}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-chronos-text">{b.title}</h3>
                    <p className="mt-1 text-xs text-chronos-text-secondary line-clamp-2">{b.summary}</p>
                  </button>
                );
              })}
            </>
          )}
        </div>

        {/* Right Detail Inspector */}
        <div className="lg:col-span-4 rounded-xl border border-chronos-border bg-chronos-card p-5 h-fit sticky top-4">
          {!selected ? (
            <p className="text-xs text-chronos-muted">Select a decision or bug record to inspect its full evidence trail.</p>
          ) : selected.kind === "decision" ? (
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <StatusBadge status={selected.data.provenance} />
                  <StatusBadge status={selected.data.verification_status} />
                </div>
                <h2 className="text-base font-semibold text-chronos-text">{selected.data.decision}</h2>
                <p className="mt-2 text-xs text-chronos-text-secondary leading-relaxed">{selected.data.reason}</p>
              </div>
              <div className="border-t border-chronos-border pt-3">
                <div className="text-[10px] font-mono uppercase tracking-wider text-chronos-muted mb-1.5">Confidence</div>
                <ConfidenceIndicator value={selected.data.confidence} />
              </div>
              <div className="border-t border-chronos-border pt-3">
                <div className="text-[10px] font-mono uppercase tracking-wider text-chronos-muted mb-2">Validity Conditions</div>
                <ul className="space-y-1 text-xs text-chronos-text-secondary">
                  {selected.data.validity_conditions.map((vc, i) => (
                    <li key={i} className="rounded bg-chronos-bg border border-chronos-border px-2.5 py-1.5">{vc}</li>
                  ))}
                </ul>
              </div>
              <div className="border-t border-chronos-border pt-3">
                <div className="text-[10px] font-mono uppercase tracking-wider text-chronos-muted mb-2">Source Evidence</div>
                <div className="space-y-1.5">
                  {selected.data.source_evidence.map((ev) => (
                    <div key={ev.evidence_id} className="rounded bg-chronos-bg border border-chronos-border px-2.5 py-2 text-[11px] font-mono">
                      <div className="text-chronos-cyan flex items-center gap-1.5">
                        {ev.source_type === "commit" ? <GitCommit className="h-3 w-3" /> : <FileCode2 className="h-3 w-3" />}
                        {ev.source_type} · {ev.source_ref}
                      </div>
                      <div className="text-chronos-muted mt-0.5">{ev.excerpt}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <StatusBadge status={selected.data.verification_status} />
                <h2 className="mt-2 text-base font-semibold text-chronos-text">{selected.data.title}</h2>
                <p className="mt-2 text-xs text-chronos-text-secondary leading-relaxed whitespace-pre-wrap">{selected.data.summary}</p>
              </div>
              <div className="border-t border-chronos-border pt-3 text-xs font-mono space-y-1.5">
                <div><span className="text-chronos-muted">Fix commit:</span> <span className="text-[#22C55E]">{(selected.data.fix_commit || "—").slice(0, 12)}</span></div>
                <div><span className="text-chronos-muted">Likely introducer:</span> <span className="text-[#F59E0B]">{(selected.data.introduced_by_commit || "unknown").slice(0, 12)}</span></div>
              </div>
              <div className="border-t border-chronos-border pt-3">
                <div className="text-[10px] font-mono uppercase tracking-wider text-chronos-muted mb-1.5">Affected Files</div>
                <div className="flex flex-wrap gap-1.5">
                  {selected.data.affected_files.map((fp) => (
                    <span key={fp} className="rounded bg-chronos-bg border border-chronos-border px-2 py-0.5 text-[11px] font-mono text-chronos-text-secondary">{fp}</span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
