"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, FolderGit2, GitBranch, Github, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { EmptyState, ErrorState, LoadingSkeleton, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { chronosApi } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace";
import { formatShortDate } from "@/lib/utils";

export default function RepositoriesPage() {
  const { repositories, loadingRepos, refreshRepositories, setSelectedRepoId, bumpRepoVersion } = useWorkspace();
  const [modalOpen, setModalOpen] = useState(false);
  const [sourceType, setSourceType] = useState<"github" | "local" | "sample">("github");
  const [sourceUrl, setSourceUrl] = useState("");
  const [localPath, setLocalPath] = useState("");
  const [branch, setBranch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await chronosApi.addRepository({
        source_type: sourceType,
        source_url: sourceType === "github" ? sourceUrl.trim() : undefined,
        local_path: sourceType === "local" ? localPath.trim() : undefined,
        branch: branch.trim() || undefined,
      });
      await refreshRepositories();
      setSelectedRepoId(res.repository.id);
      bumpRepoVersion();
      setModalOpen(false);
      setSourceUrl("");
      setLocalPath("");
      setBranch("");
    } catch (err: any) {
      setError(err.message || "Failed to connect repository.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReanalyze = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await chronosApi.reanalyzeRepository(id);
      await refreshRepositories();
      bumpRepoVersion();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Remove this repository and its extracted analysis data from CHRONOS?")) return;
    setBusyId(id);
    try {
      await chronosApi.deleteRepository(id);
      await refreshRepositories();
      bumpRepoVersion();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Repository Explorer"
        subtitle="Connect public GitHub repositories or local Git repositories for historical archaeology."
        actions={
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-chronos-violet hover:bg-[#7C3AED] px-4 py-2 text-xs font-medium text-white transition"
          >
            <Plus className="h-3.5 w-3.5" /> Connect Repository
          </button>
        }
      />

      {error && <div className="mb-4"><ErrorState message={error} /></div>}

      {loadingRepos ? (
        <LoadingSkeleton rows={4} />
      ) : repositories.length === 0 ? (
        <EmptyState
          title="No repositories indexed"
          description="Add a GitHub URL, a local Git directory path, or reload the real sample repository to inspect commits, functions, and decisions."
          action={
            <button
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-chronos-violet px-4 py-2 text-xs font-medium text-white"
            >
              <Plus className="h-3.5 w-3.5" /> Connect Repository
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {repositories.map((repo) => {
            const topLangs = Object.entries(repo.languages || {}).slice(0, 3);
            return (
              <div key={repo.id} className="rounded-xl border border-chronos-border bg-chronos-card p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {repo.source_type === "github" ? (
                          <Github className="h-4 w-4 text-chronos-cyan shrink-0" />
                        ) : (
                          <FolderGit2 className="h-4 w-4 text-chronos-violet shrink-0" />
                        )}
                        <Link
                          href={`/app/repositories/${repo.id}`}
                          className="text-base font-semibold text-chronos-text hover:text-chronos-cyan truncate transition"
                        >
                          {repo.owner}/{repo.name}
                        </Link>
                        {repo.is_sample && (
                          <span className="rounded border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#F59E0B]">
                            SAMPLE
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex items-center gap-3 text-[11px] font-mono text-chronos-muted">
                        <span className="inline-flex items-center gap-1">
                          <GitBranch className="h-3 w-3" /> {repo.default_branch}
                        </span>
                        <span>HEAD: {(repo.latest_commit || "—").slice(0, 8)}</span>
                      </div>
                    </div>
                    <StatusBadge status={repo.analysis_status} />
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg border border-chronos-border bg-chronos-bg py-2">
                      <div className="text-sm font-mono font-semibold text-chronos-text">{repo.total_commits}</div>
                      <div className="text-[10px] font-mono text-chronos-muted">Commits</div>
                    </div>
                    <div className="rounded-lg border border-chronos-border bg-chronos-bg py-2">
                      <div className="text-sm font-mono font-semibold text-chronos-text">{repo.total_files}</div>
                      <div className="text-[10px] font-mono text-chronos-muted">Files</div>
                    </div>
                    <div className="rounded-lg border border-chronos-border bg-chronos-bg py-2">
                      <div className="text-sm font-mono font-semibold text-chronos-text">{repo.total_functions}</div>
                      <div className="text-[10px] font-mono text-chronos-muted">Symbols</div>
                    </div>
                  </div>

                  {topLangs.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {topLangs.map(([lang, pct]) => (
                        <span key={lang} className="rounded bg-chronos-elevated border border-chronos-border px-2 py-0.5 text-[10px] font-mono text-chronos-text-secondary">
                          {lang} {pct}%
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-5 pt-3 border-t border-chronos-border flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono text-chronos-muted">
                    Analyzed {formatShortDate(repo.last_analyzed_at)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleReanalyze(repo.id)}
                      disabled={busyId === repo.id}
                      className="rounded-lg border border-chronos-border bg-chronos-bg hover:bg-chronos-elevated p-1.5 text-chronos-text-secondary transition"
                      title="Re-analyze repository"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${busyId === repo.id ? "animate-spin" : ""}`} />
                    </button>
                    <button
                      onClick={() => handleDelete(repo.id)}
                      disabled={busyId === repo.id}
                      className="rounded-lg border border-chronos-border bg-chronos-bg hover:border-[#EF4444]/50 hover:text-[#EF4444] p-1.5 text-chronos-text-secondary transition"
                      title="Remove repository"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <Link
                      href={`/app/repositories/${repo.id}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-chronos-elevated border border-chronos-border hover:border-chronos-violet px-2.5 py-1.5 text-xs font-medium text-chronos-text transition"
                    >
                      Inspect <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Connect Repository Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={() => setModalOpen(false)}>
          <div className="w-full max-w-lg rounded-2xl border border-chronos-border bg-[#111114] p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Connect Repository</h2>
              <button onClick={() => setModalOpen(false)} className="text-chronos-muted hover:text-chronos-text">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-5">
              {(["github", "local", "sample"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSourceType(t)}
                  className={`rounded-lg border px-3 py-2 text-xs font-mono capitalize transition ${
                    sourceType === t
                      ? "border-chronos-violet bg-chronos-violet/15 text-chronos-text"
                      : "border-chronos-border bg-chronos-card text-chronos-muted hover:text-chronos-text"
                  }`}
                >
                  {t === "github" ? "GitHub URL" : t === "local" ? "Local Path" : "Sample Demo"}
                </button>
              ))}
            </div>

            <form onSubmit={handleConnect} className="space-y-4">
              {sourceType === "github" && (
                <div>
                  <label className="block text-xs font-mono text-chronos-text-secondary mb-1.5">Public GitHub URL</label>
                  <input
                    required
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    placeholder="https://github.com/owner/repository"
                    className="w-full rounded-lg border border-chronos-border bg-chronos-bg px-3 py-2 text-sm text-chronos-text placeholder:text-chronos-muted focus:border-chronos-violet focus:outline-none"
                  />
                </div>
              )}
              {sourceType === "local" && (
                <div>
                  <label className="block text-xs font-mono text-chronos-text-secondary mb-1.5">Local Git Repository Path</label>
                  <input
                    required
                    value={localPath}
                    onChange={(e) => setLocalPath(e.target.value)}
                    placeholder="C:\path\to\your\git-repo"
                    className="w-full rounded-lg border border-chronos-border bg-chronos-bg px-3 py-2 text-sm font-mono text-chronos-text placeholder:text-chronos-muted focus:border-chronos-violet focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-chronos-muted">
                    Secrets (.env, *.pem, *.key, credentials) are automatically excluded during ingestion.
                  </p>
                </div>
              )}
              {sourceType === "sample" && (
                <div className="rounded-lg border border-chronos-border bg-chronos-card p-3 text-xs text-chronos-text-secondary">
                  Creates and analyzes the local <code className="font-mono text-chronos-cyan">chronos-payments-demo</code> multi-commit Git repository containing real retry decisions, bug-fix regressions, co-change pairs, and pytest suites.
                </div>
              )}

              {sourceType !== "sample" && (
                <div>
                  <label className="block text-xs font-mono text-chronos-text-secondary mb-1.5">Branch (optional)</label>
                  <input
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    placeholder="Default branch"
                    className="w-full rounded-lg border border-chronos-border bg-chronos-bg px-3 py-2 text-sm font-mono text-chronos-text placeholder:text-chronos-muted focus:border-chronos-violet focus:outline-none"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-chronos-border bg-chronos-card px-4 py-2 text-xs text-chronos-text-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-chronos-violet hover:bg-[#7C3AED] px-4 py-2 text-xs font-medium text-white disabled:opacity-50 transition"
                >
                  {submitting ? "Ingesting & Analyzing…" : "Ingest & Analyze"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
