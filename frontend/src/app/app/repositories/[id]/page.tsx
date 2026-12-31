"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, FileCode2, GitBranch, GitCommit, Search } from "lucide-react";
import { CodeDiffViewer } from "@/components/CodeDiffViewer";
import { ConfidenceIndicator, ErrorState, LoadingSkeleton, StatusBadge } from "@/components/ui/Primitives";
import { chronosApi } from "@/lib/api";
import { cn, formatShortDate } from "@/lib/utils";
import type { BugRecord, CommitRecord, DecisionRecord, FunctionSymbol, Repository } from "@/types/chronos";

const TABS = ["overview", "commits", "files", "functions", "dependencies", "decisions", "bugs", "tests"] as const;
type TabKey = (typeof TABS)[number];

export default function RepositoryDetailPage() {
  const params = useParams();
  const repoId = String(params?.id || "");
  const [tab, setTab] = useState<TabKey>("commits");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<{
    repository: Repository;
    commits: CommitRecord[];
    functions: FunctionSymbol[];
    decisions: DecisionRecord[];
    bugs: BugRecord[];
  } | null>(null);
  const [selectedCommitSha, setSelectedCommitSha] = useState<string>("");
  const [fileFilter, setFileFilter] = useState("");
  const [selectedFile, setSelectedFile] = useState<string>("");

  useEffect(() => {
    if (!repoId) return;
    setLoading(true);
    chronosApi
      .getRepositoryDetail(repoId)
      .then((res) => {
        setDetail(res);
        setSelectedCommitSha(res.commits[0]?.sha || "");
      })
      .catch((e: any) => setError(e.message))
      .finally(() => setLoading(false));
  }, [repoId]);

  const selectedCommit = useMemo(
    () => detail?.commits.find((c) => c.sha === selectedCommitSha) || detail?.commits[0] || null,
    [detail, selectedCommitSha]
  );

  const filteredChangedFiles = useMemo(() => {
    const cfs = selectedCommit?.changed_files || [];
    const q = fileFilter.trim().toLowerCase();
    return q ? cfs.filter((f) => f.path.toLowerCase().includes(q)) : cfs;
  }, [selectedCommit, fileFilter]);

  const focusedDiff = useMemo(() => {
    if (!selectedCommit?.diff_preview) return "";
    if (!selectedFile) return selectedCommit.diff_preview;
    const chunks = selectedCommit.diff_preview.split(/(?=diff --git )/);
    const match = chunks.find((ch) => ch.includes(`b/${selectedFile}`));
    return match || selectedCommit.diff_preview;
  }, [selectedCommit, selectedFile]);

  if (loading) return <LoadingSkeleton rows={6} />;
  if (error || !detail) return <ErrorState message={error || "Repository not found."} />;

  const { repository: repo, commits, functions, decisions, bugs } = detail;

  return (
    <div>
      <div className="mb-5">
        <Link href="/app/repositories" className="inline-flex items-center gap-1 text-xs font-mono text-chronos-muted hover:text-chronos-text mb-2">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Repositories
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight flex items-center gap-2.5">
              <span>{repo.owner}/{repo.name}</span>
              {repo.is_sample && (
                <span className="rounded border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-2 py-0.5 text-[10px] font-mono text-[#F59E0B]">
                  SAMPLE
                </span>
              )}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs font-mono text-chronos-muted">
              <span className="inline-flex items-center gap-1"><GitBranch className="h-3 w-3 text-chronos-cyan" /> {repo.default_branch}</span>
              <span>{repo.total_commits} commits</span>
              <span>{repo.total_files} files</span>
              <span>{repo.total_functions} symbols</span>
            </div>
          </div>
          <StatusBadge status={repo.analysis_status} />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-chronos-border mb-5">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "px-3.5 py-2 text-xs font-medium capitalize whitespace-nowrap border-b-2 transition",
              tab === t
                ? "border-chronos-violet text-chronos-text"
                : "border-transparent text-chronos-muted hover:text-chronos-text"
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {/* COMMITS TAB (Reference Image 3 inspired: Commit list + Filterable changed files + Split/Unified Diff) */}
      {tab === "commits" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 rounded-xl border border-chronos-border bg-chronos-secondary p-3">
          {/* Left: Commit List */}
          <div className="xl:col-span-3 rounded-lg border border-chronos-border bg-chronos-bg overflow-hidden flex flex-col max-h-[580px]">
            <div className="border-b border-chronos-border px-3 py-2 text-[11px] font-mono text-chronos-muted flex items-center justify-between">
              <span className="flex items-center gap-1.5"><GitCommit className="h-3.5 w-3.5 text-chronos-violet" /> Commits</span>
              <span>{commits.length}</span>
            </div>
            <div className="overflow-y-auto divide-y divide-chronos-border/50">
              {commits.map((c) => {
                const active = selectedCommit?.sha === c.sha;
                return (
                  <button
                    key={c.sha}
                    onClick={() => {
                      setSelectedCommitSha(c.sha);
                      setSelectedFile("");
                    }}
                    className={cn(
                      "w-full text-left px-3 py-2.5 transition",
                      active ? "bg-chronos-violet/15 border-l-2 border-l-chronos-violet" : "hover:bg-chronos-card"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="text-chronos-cyan">{c.short_sha}</span>
                      <span className="text-chronos-muted">{c.classification}</span>
                    </div>
                    <div className="mt-1 text-xs font-medium text-chronos-text line-clamp-2">{c.summary}</div>
                    <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono">
                      <span className="text-chronos-muted truncate">{c.author_name}</span>
                      <span>
                        <span className="text-[#22C55E]">+{c.insertions}</span>{" "}
                        <span className="text-[#EF4444]">-{c.deletions}</span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Middle: Changed Files Filter */}
          <div className="xl:col-span-3 rounded-lg border border-chronos-border bg-chronos-bg overflow-hidden flex flex-col max-h-[580px]">
            <div className="border-b border-chronos-border p-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-chronos-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={fileFilter}
                  onChange={(e) => setFileFilter(e.target.value)}
                  placeholder="Filter files…"
                  className="w-full rounded border border-chronos-border bg-chronos-card pl-8 pr-2 py-1 text-xs text-chronos-text placeholder:text-chronos-muted focus:border-chronos-violet focus:outline-none"
                />
              </div>
            </div>
            <div className="overflow-y-auto p-1.5 space-y-0.5">
              <button
                onClick={() => setSelectedFile("")}
                className={cn(
                  "w-full text-left rounded px-2.5 py-1.5 text-xs font-mono transition",
                  !selectedFile ? "bg-chronos-elevated text-chronos-text" : "text-chronos-muted hover:text-chronos-text"
                )}
              >
                All changed files ({selectedCommit?.changed_files.length || 0})
              </button>
              {filteredChangedFiles.map((f) => (
                <button
                  key={f.path}
                  onClick={() => setSelectedFile(f.path)}
                  className={cn(
                    "w-full flex items-center justify-between gap-2 rounded px-2.5 py-1.5 text-left text-xs font-mono transition",
                    selectedFile === f.path
                      ? "bg-chronos-violet/20 text-chronos-text border border-chronos-violet/30"
                      : "text-chronos-text-secondary hover:bg-chronos-card"
                  )}
                >
                  <span className="truncate flex items-center gap-1.5">
                    <FileCode2 className="h-3 w-3 text-chronos-cyan shrink-0" />
                    {f.path.split("/").pop()}
                  </span>
                  <span className="text-[10px] shrink-0">
                    <span className="text-[#22C55E]">+{f.insertions}</span>{" "}
                    <span className="text-[#EF4444]">-{f.deletions}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Right: Split / Unified Diff Viewer */}
          <div className="xl:col-span-6 space-y-3 min-w-0">
            {selectedCommit && (
              <div className="rounded-lg border border-chronos-border bg-chronos-bg p-3.5">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="font-mono text-xs text-chronos-cyan">{selectedCommit.sha.slice(0, 12)}</span>
                  <span className="text-xs text-chronos-muted">· {selectedCommit.author_name}</span>
                  <span className="text-xs text-chronos-muted">· {formatShortDate(selectedCommit.committed_at)}</span>
                </div>
                <pre className="text-xs text-chronos-text-secondary whitespace-pre-wrap font-sans leading-relaxed">
                  {selectedCommit.message}
                </pre>
              </div>
            )}
            <CodeDiffViewer
              diff={focusedDiff}
              fileName={selectedFile || `${selectedCommit?.short_sha || "HEAD"} · full diff`}
              defaultMode="split"
            />
          </div>
        </div>
      )}

      {tab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-xl border border-chronos-border bg-chronos-card p-5">
            <h2 className="text-sm font-semibold mb-3">README Summary</h2>
            <pre className="text-xs text-chronos-text-secondary whitespace-pre-wrap font-mono leading-relaxed">
              {repo.readme_summary || "No README found in repository."}
            </pre>
          </div>
          <div className="space-y-4">
            <div className="rounded-xl border border-chronos-border bg-chronos-card p-5">
              <h3 className="text-xs font-mono uppercase tracking-wider text-chronos-muted mb-3">Languages</h3>
              <div className="space-y-2">
                {Object.entries(repo.languages || {}).map(([lang, pct]) => (
                  <div key={lang}>
                    <div className="flex justify-between text-xs mb-1">
                      <span>{lang}</span><span className="font-mono text-chronos-muted">{pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-chronos-elevated overflow-hidden">
                      <div className="h-full bg-chronos-cyan rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-chronos-border bg-chronos-card p-5">
              <h3 className="text-xs font-mono uppercase tracking-wider text-chronos-muted mb-2">Tags & Branches</h3>
              <div className="flex flex-wrap gap-1.5">
                {repo.branches.map((b) => (
                  <span key={b} className="rounded bg-chronos-bg border border-chronos-border px-2 py-0.5 text-[10px] font-mono text-chronos-cyan">{b}</span>
                ))}
                {repo.tags.map((tg) => (
                  <span key={tg} className="rounded bg-chronos-bg border border-chronos-border px-2 py-0.5 text-[10px] font-mono text-chronos-violet">{tg}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "files" && (
        <div className="rounded-xl border border-chronos-border bg-chronos-card overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[560px]">
            <thead className="border-b border-chronos-border bg-chronos-secondary text-[11px] font-mono text-chronos-muted">
              <tr><th className="px-4 py-2.5">Path</th><th className="px-4 py-2.5">Language</th><th className="px-4 py-2.5">Role</th><th className="px-4 py-2.5">Size</th></tr>
            </thead>
            <tbody className="divide-y divide-chronos-border/50 font-mono">
              {repo.file_tree.map((f) => (
                <tr key={f.path} className="hover:bg-chronos-elevated/40">
                  <td className="px-4 py-2 text-chronos-text">{f.path}</td>
                  <td className="px-4 py-2 text-chronos-text-secondary">{f.language}</td>
                  <td className="px-4 py-2 text-chronos-cyan">{f.is_test ? "test" : f.is_doc ? "doc" : f.is_config ? "config" : "source"}</td>
                  <td className="px-4 py-2 text-chronos-muted">{f.size} B</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "functions" && (
        <div className="rounded-xl border border-chronos-border bg-chronos-card overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[680px]">
            <thead className="border-b border-chronos-border bg-chronos-secondary text-[11px] font-mono text-chronos-muted">
              <tr><th className="px-4 py-2.5">Symbol</th><th className="px-4 py-2.5">File</th><th className="px-4 py-2.5">Kind</th><th className="px-4 py-2.5">Introduced</th><th className="px-4 py-2.5">Touches</th></tr>
            </thead>
            <tbody className="divide-y divide-chronos-border/50 font-mono">
              {functions.map((fn) => (
                <tr key={fn.id} className="hover:bg-chronos-elevated/40">
                  <td className="px-4 py-2.5 text-chronos-text font-medium">{fn.signature || fn.name}</td>
                  <td className="px-4 py-2.5 text-chronos-text-secondary">{fn.file_path}:{fn.start_line}</td>
                  <td className="px-4 py-2.5 text-chronos-violet">{fn.kind}</td>
                  <td className="px-4 py-2.5 text-chronos-cyan">{fn.introduced_commit || "—"}</td>
                  <td className="px-4 py-2.5 text-chronos-muted">{fn.change_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "dependencies" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-chronos-border bg-chronos-card p-5">
            <h3 className="text-sm font-semibold mb-3">Declared Dependencies</h3>
            <div className="space-y-2">
              {repo.dependencies.map((d, i) => (
                <div key={i} className="flex items-center justify-between rounded-lg border border-chronos-border bg-chronos-bg px-3 py-2 text-xs font-mono">
                  <span className="text-chronos-text">{d.name}</span>
                  <span className="text-chronos-cyan">{d.version} · {d.source_file}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-chronos-border bg-chronos-card p-5">
            <h3 className="text-sm font-semibold mb-3">Import Relationships</h3>
            <div className="space-y-1.5 max-h-[380px] overflow-y-auto">
              {repo.imports.map((imp, i) => (
                <div key={i} className="rounded border border-chronos-border bg-chronos-bg px-3 py-1.5 text-[11px] font-mono text-chronos-text-secondary">
                  <span className="text-chronos-text">{imp.source_file}</span> → <span className="text-chronos-violet">{imp.target_module}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "decisions" && (
        <div className="space-y-3">
          {decisions.map((d) => (
            <div key={d.id} className="rounded-xl border border-chronos-border bg-chronos-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <span className="font-mono text-xs text-chronos-cyan">{d.decision_code}</span>
                <div className="flex items-center gap-2">
                  <StatusBadge status={d.provenance} />
                  <StatusBadge status={d.verification_status} />
                  <ConfidenceIndicator value={d.confidence} compact />
                </div>
              </div>
              <h3 className="text-sm font-semibold text-chronos-text">{d.decision}</h3>
              <p className="mt-1 text-xs text-chronos-text-secondary">{d.reason}</p>
            </div>
          ))}
        </div>
      )}

      {tab === "bugs" && (
        <div className="space-y-3">
          {bugs.map((b) => (
            <div key={b.id} className="rounded-xl border border-chronos-border bg-chronos-card p-4">
              <div className="flex items-center justify-between gap-2 mb-1">
                <h3 className="text-sm font-semibold text-chronos-text">{b.title}</h3>
                <span className="font-mono text-[11px] text-[#EF4444]">fix {(b.fix_commit || "").slice(0, 8)}</span>
              </div>
              <p className="text-xs text-chronos-text-secondary">{b.summary}</p>
            </div>
          ))}
        </div>
      )}

      {tab === "tests" && (
        <div className="rounded-xl border border-chronos-border bg-chronos-card p-5 space-y-2">
          {repo.test_files.length === 0 ? (
            <p className="text-xs text-chronos-muted">No test files detected.</p>
          ) : (
            repo.test_files.map((tf) => (
              <div key={tf} className="rounded-lg border border-chronos-border bg-chronos-bg px-3 py-2 font-mono text-xs text-[#22C55E]">
                {tf}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
