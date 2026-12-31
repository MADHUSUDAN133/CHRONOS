"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Lock,
  Play,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { CodeDiffViewer } from "@/components/CodeDiffViewer";
import { ErrorState, LoadingSkeleton, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { chronosApi } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import type { ExperimentRecord } from "@/types/chronos";

function CounterfactualLabContent() {
  const searchParams = useSearchParams();
  const initialExpId = searchParams.get("exp");
  const { selectedRepoId, repositories, backendStatus } = useWorkspace();

  const [experiments, setExperiments] = useState<ExperimentRecord[]>([]);
  const [activeExp, setActiveExp] = useState<ExperimentRecord | null>(null);
  const [repoFiles, setRepoFiles] = useState<string[]>([]);
  const [repoFuncs, setRepoFuncs] = useState<string[]>([]);
  const [repoCommits, setRepoCommits] = useState<Array<{ sha: string; short_sha: string; summary: string }>>([]);

  // Builder state
  const [expType, setExpType] = useState("remove_function");
  const [targetFile, setTargetFile] = useState("");
  const [targetFunction, setTargetFunction] = useState("");
  const [targetCommit, setTargetCommit] = useState("");
  const [description, setDescription] = useState("What would happen if we removed the payment retry mechanism?");
  const [customPatch, setCustomPatch] = useState("");
  const [planning, setPlanning] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadList = async () => {
    const list = await chronosApi.listExperiments(selectedRepoId || undefined);
    setExperiments(list);
    if (initialExpId) {
      const found = list.find((e) => e.id === initialExpId);
      if (found) setActiveExp(found);
    } else if (!activeExp && list.length > 0) {
      setActiveExp(list[0]);
    }
  };

  useEffect(() => {
    loadList();
    if (!selectedRepoId) return;
    chronosApi
      .getRepositoryDetail(selectedRepoId)
      .then((d) => {
        const files = d.repository.file_tree.filter((f) => f.path.endsWith(".py") || f.path.endsWith(".ts")).map((f) => f.path);
        setRepoFiles(files);
        setRepoFuncs(d.functions.map((fn) => fn.name));
        setRepoCommits(d.commits.map((c) => ({ sha: c.sha, short_sha: c.short_sha, summary: c.summary })));
        if (files.includes("payment_service.py")) setTargetFile("payment_service.py");
        else if (files[0]) setTargetFile(files[0]);
        if (d.functions.some((f) => f.name === "retry_payment")) setTargetFunction("retry_payment");
        else if (d.functions[0]) setTargetFunction(d.functions[0].name);
        if (d.commits[0]) setTargetCommit(d.commits[0].sha);
      })
      .catch(() => {});
  }, [selectedRepoId]);

  const handlePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRepoId) return;
    setPlanning(true);
    setError(null);
    try {
      const plan = await chronosApi.planExperiment({
        repo_id: selectedRepoId,
        experiment_type: expType,
        target_file: targetFile || undefined,
        target_function: targetFunction || undefined,
        target_commit: targetCommit || undefined,
        description,
        custom_patch: expType === "custom_intervention" || expType === "modify_function" ? customPatch || undefined : undefined,
      });
      setActiveExp(plan);
      await loadList();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setPlanning(false);
    }
  };

  const handleApprove = async (approved: boolean) => {
    if (!activeExp) return;
    setExecuting(true);
    setError(null);
    try {
      const updated = await chronosApi.approveExperiment(activeExp.id, approved, "workspace_user");
      setActiveExp(updated);
      await loadList();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Counterfactual Code Laboratory"
        subtitle="Explore alternative histories of your code inside isolated, approval-gated sandboxes."
        actions={
          <div className="inline-flex items-center gap-2 rounded-lg border border-chronos-border bg-chronos-card px-3 py-1.5 text-[11px] font-mono">
            <Lock className="h-3.5 w-3.5 text-chronos-cyan" />
            {backendStatus.docker ? (
              <span className="text-[#22C55E]">Docker Sandbox Active</span>
            ) : (
              <span className="text-[#F59E0B]">Docker Unavailable · Diff-Only Mode</span>
            )}
          </div>
        }
      />

      {error && <div className="mb-4"><ErrorState message={error} /></div>}

      {!backendStatus.docker && (
        <div className="mb-5 rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-3.5 flex items-start gap-2.5 text-xs text-[#F59E0B]">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Docker is not installed on this host. For security, CHRONOS never executes arbitrary repository code directly on the host.
            Experiments still create isolated disposable copies, apply the real intervention, compute unified diffs &amp; static call-site impacts,
            and honestly mark dynamic test execution as skipped.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Experiment Plan Builder */}
        <div className="xl:col-span-4 space-y-4">
          <form onSubmit={handlePlan} className="rounded-xl border border-chronos-border bg-chronos-card p-5 space-y-3.5">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-chronos-violet mb-1">
              <FlaskConical className="h-4 w-4" /> New Intervention
            </div>

            <div>
              <label className="block text-[11px] font-mono text-chronos-muted mb-1">Experiment Type</label>
              <select
                value={expType}
                onChange={(e) => setExpType(e.target.value)}
                className="w-full rounded-lg border border-chronos-border bg-chronos-bg px-3 py-2 text-xs text-chronos-text focus:border-chronos-violet focus:outline-none"
              >
                <option value="remove_function">Remove function</option>
                <option value="revert_commit">Revert commit</option>
                <option value="change_config">Change configuration</option>
                <option value="remove_dependency">Remove dependency</option>
                <option value="modify_function">Modify function (custom patch)</option>
                <option value="custom_intervention">Custom intervention</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-mono text-chronos-muted mb-1">Target Commit</label>
              <select
                value={targetCommit}
                onChange={(e) => setTargetCommit(e.target.value)}
                className="w-full rounded-lg border border-chronos-border bg-chronos-bg px-3 py-2 text-xs font-mono text-chronos-text focus:border-chronos-violet focus:outline-none"
              >
                {repoCommits.map((c) => (
                  <option key={c.sha} value={c.sha}>{c.short_sha} · {c.summary.slice(0, 38)}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-mono text-chronos-muted mb-1">Target File</label>
              <select
                value={targetFile}
                onChange={(e) => setTargetFile(e.target.value)}
                className="w-full rounded-lg border border-chronos-border bg-chronos-bg px-3 py-2 text-xs font-mono text-chronos-text focus:border-chronos-violet focus:outline-none"
              >
                <option value="">(optional)</option>
                {repoFiles.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-mono text-chronos-muted mb-1">Target Function / Symbol</label>
              <input
                list="chronos-func-list"
                value={targetFunction}
                onChange={(e) => setTargetFunction(e.target.value)}
                placeholder="e.g. retry_payment"
                className="w-full rounded-lg border border-chronos-border bg-chronos-bg px-3 py-2 text-xs font-mono text-chronos-text focus:border-chronos-violet focus:outline-none"
              />
              <datalist id="chronos-func-list">
                {repoFuncs.map((fn) => <option key={fn} value={fn} />)}
              </datalist>
            </div>

            <div>
              <label className="block text-[11px] font-mono text-chronos-muted mb-1">Counterfactual Question</label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-chronos-border bg-chronos-bg px-3 py-2 text-xs text-chronos-text focus:border-chronos-violet focus:outline-none"
              />
            </div>

            {(expType === "custom_intervention" || expType === "modify_function") && (
              <div>
                <label className="block text-[11px] font-mono text-chronos-muted mb-1">Replacement File Content</label>
                <textarea
                  rows={5}
                  value={customPatch}
                  onChange={(e) => setCustomPatch(e.target.value)}
                  placeholder="Paste replacement source code…"
                  className="w-full rounded-lg border border-chronos-border bg-chronos-bg px-3 py-2 text-xs font-mono text-chronos-text focus:border-chronos-violet focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={!selectedRepoId || planning}
              className="w-full rounded-lg bg-chronos-violet hover:bg-[#7C3AED] text-white text-xs font-medium py-2.5 disabled:opacity-50 transition"
            >
              {planning ? "Generating Plan…" : "Generate Experiment Plan"}
            </button>
          </form>

          {/* Recent experiments selector */}
          <div className="rounded-xl border border-chronos-border bg-chronos-card p-4">
            <div className="text-[11px] font-mono uppercase tracking-wider text-chronos-muted mb-2.5">
              Saved Experiments ({experiments.length})
            </div>
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {experiments.map((exp) => (
                <button
                  key={exp.id}
                  onClick={() => setActiveExp(exp)}
                  className={cn(
                    "w-full text-left rounded-lg border px-3 py-2 transition",
                    activeExp?.id === exp.id
                      ? "border-chronos-violet bg-chronos-elevated"
                      : "border-chronos-border bg-chronos-bg hover:border-[#3F3F46]"
                  )}
                >
                  <div className="text-xs font-medium text-chronos-text truncate">{exp.title}</div>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-[10px] font-mono text-chronos-muted">{exp.experiment_type}</span>
                    <StatusBadge status={exp.status} />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Plan Approval / Execution Timeline / Comparison / Report */}
        <div className="xl:col-span-8 space-y-5 min-w-0">
          {!activeExp ? (
            <div className="rounded-xl border border-dashed border-chronos-border bg-chronos-card/50 p-12 text-center">
              <FlaskConical className="h-8 w-8 text-chronos-muted mx-auto mb-3" />
              <p className="text-sm font-medium text-chronos-text">Ready to investigate an alternative history</p>
              <p className="mt-1 text-xs text-chronos-muted">Configure an intervention on the left and click Generate Experiment Plan.</p>
            </div>
          ) : (
            <>
              {/* Header + Approval Bar */}
              <div className="rounded-xl border border-chronos-border bg-chronos-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <StatusBadge status={activeExp.status} />
                      <StatusBadge status={activeExp.verification_status} />
                      <span className="text-[11px] font-mono text-chronos-muted">{activeExp.execution_mode}</span>
                    </div>
                    <h2 className="text-lg font-semibold text-chronos-text">{activeExp.title}</h2>
                    <p className="mt-1 text-xs text-chronos-text-secondary">{activeExp.question}</p>
                  </div>

                  {activeExp.status === "awaiting_approval" && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleApprove(false)}
                        disabled={executing}
                        className="inline-flex items-center gap-1 rounded-lg border border-chronos-border bg-chronos-bg hover:border-[#EF4444]/50 hover:text-[#EF4444] px-3 py-2 text-xs font-medium text-chronos-text-secondary transition"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                      <button
                        onClick={() => handleApprove(true)}
                        disabled={executing}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] px-4 py-2 text-xs font-medium text-black disabled:opacity-50 transition"
                      >
                        <Play className="h-3.5 w-3.5" /> {executing ? "Running…" : "Approve & Run"}
                      </button>
                    </div>
                  )}
                </div>

                {/* Security constraints summary */}
                {activeExp.plan?.security_constraints && (
                  <div className="mt-4 pt-4 border-t border-chronos-border grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div>
                      <div className="text-[10px] font-mono uppercase text-chronos-muted mb-1.5">Affected Files &amp; Tests</div>
                      <div className="space-y-1 font-mono text-[11px] text-chronos-text-secondary">
                        {(activeExp.plan.affected_files || []).map((f: string) => (
                          <div key={f} className="rounded bg-chronos-bg border border-chronos-border px-2 py-1">{f}</div>
                        ))}
                        {(activeExp.plan.relevant_tests || []).map((tf: string) => (
                          <div key={tf} className="rounded bg-chronos-bg border border-chronos-border px-2 py-1 text-[#22C55E]">{tf}</div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-mono uppercase text-chronos-muted mb-1.5">Safety Constraints</div>
                      <ul className="space-y-1 text-[11px] text-chronos-text-secondary">
                        {activeExp.plan.security_constraints.slice(0, 4).map((sc: string, i: number) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5 text-chronos-cyan shrink-0 mt-0.5" />
                            <span>{sc}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              {/* Execution Timeline */}
              {activeExp.timeline?.length > 0 && (
                <div className="rounded-xl border border-chronos-border bg-chronos-card p-5">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-chronos-muted mb-3">Execution Timeline</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {activeExp.timeline.map((st, idx) => (
                      <div key={idx} className="rounded-lg border border-chronos-border bg-chronos-bg px-3 py-2 flex items-center justify-between gap-2 text-xs">
                        <span className="truncate text-chronos-text-secondary">{st.label}</span>
                        <StatusBadge status={st.status} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Split Diff Comparison */}
              {(activeExp.unified_diff || activeExp.original_code) && (
                <CodeDiffViewer
                  diff={activeExp.unified_diff}
                  originalCode={activeExp.original_code}
                  modifiedCode={activeExp.counterfactual_code}
                  fileName={activeExp.target_file || "counterfactual.diff"}
                  defaultMode="split"
                />
              )}

              {/* Experiment Report & Limitations */}
              {activeExp.report?.conclusion && (
                <div className="rounded-xl border border-chronos-border bg-chronos-card p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-chronos-text">Verified Experiment Report</h3>
                    <span className="text-[11px] font-mono text-chronos-cyan">
                      +{activeExp.comparison?.lines_added ?? 0} / -{activeExp.comparison?.lines_removed ?? 0} lines
                    </span>
                  </div>
                  <p className="text-sm text-chronos-text-secondary leading-relaxed">{activeExp.report.conclusion}</p>

                  {activeExp.comparison?.static_remaining_call_sites?.length > 0 && (
                    <div className="rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-3 text-xs text-[#F59E0B] flex items-start gap-2">
                      <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>
                        Static call sites still referencing removed symbol:{" "}
                        <code className="font-mono">{activeExp.comparison.static_remaining_call_sites.join(", ")}</code>
                      </span>
                    </div>
                  )}

                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-chronos-muted mb-1.5">Limitations &amp; Honesty Statement</div>
                    <ul className="space-y-1 text-xs text-chronos-muted list-disc pl-4">
                      {(activeExp.report.limitations || activeExp.limitations || []).map((l: string, i: number) => (
                        <li key={i}>{l}</li>
                      ))}
                    </ul>
                  </div>

                  {activeExp.logs && (
                    <div>
                      <div className="text-[10px] font-mono uppercase tracking-wider text-chronos-muted mb-1.5">Execution Logs</div>
                      <pre className="rounded-lg border border-chronos-border bg-chronos-bg p-3 text-[11px] font-mono text-chronos-text-secondary overflow-x-auto max-h-56 overflow-y-auto whitespace-pre-wrap">
                        {activeExp.logs}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CounterfactualLabPage() {
  return (
    <Suspense fallback={<LoadingSkeleton rows={5} />}>
      <CounterfactualLabContent />
    </Suspense>
  );
}
