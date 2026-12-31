"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, Bot, Cpu, RefreshCw } from "lucide-react";
import { LoadingSkeleton, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { chronosApi } from "@/lib/api";
import type { AgentInfo } from "@/types/chronos";

export default function AgentsPage() {
  const [orchestratorMode, setOrchestratorMode] = useState("");
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [runs, setRuns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    chronosApi
      .getAgents()
      .then((res) => {
        setOrchestratorMode(res.orchestrator_mode);
        setAgents(res.agents);
        setRuns(res.runs);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingSkeleton rows={6} />;

  const latestSteps = runs[0]?.steps || [];

  return (
    <div>
      <PageHeader
        title="Agent Control Center"
        subtitle="Inspect all eight specialized agents, the central orchestration pipeline, and execution traces."
        actions={
          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-chronos-border bg-chronos-card px-3 py-1.5 text-[11px] font-mono text-chronos-cyan">
              Orchestrator: {orchestratorMode}
            </span>
            <button onClick={load} className="rounded-lg border border-chronos-border bg-chronos-card p-2 hover:bg-chronos-elevated">
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        }
      />

      {/* Orchestration flow strip */}
      <div className="mb-5 rounded-xl border border-chronos-border bg-chronos-card p-5">
        <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-chronos-violet mb-3">
          <Cpu className="h-4 w-4" /> Workflow State Graph
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          {["Archaeologist", "Decisions & Bugs", "Invariants", "Decision Health", "Adversarial Verifier", "Counterfactual Planner", "Risk Analyst"].map((s, i, arr) => (
            <React.Fragment key={s}>
              <span className="rounded-lg border border-chronos-border bg-chronos-bg px-3 py-1.5 text-chronos-text">{s}</span>
              {i < arr.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-chronos-cyan" />}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* 8 Agent Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        {agents.map((ag) => (
          <div key={ag.id} className="rounded-xl border border-chronos-border bg-chronos-card p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <Bot className="h-4 w-4 text-chronos-violet" />
                <StatusBadge status={ag.status} />
              </div>
              <h2 className="text-sm font-semibold text-chronos-text">{ag.name}</h2>
              <p className="text-[11px] font-mono text-chronos-cyan mt-0.5">{ag.role}</p>
              <p className="mt-2 text-xs text-chronos-text-secondary leading-relaxed">{ag.description}</p>
            </div>
            <div className="mt-4 pt-3 border-t border-chronos-border text-[11px] font-mono space-y-1">
              <div className="text-chronos-muted truncate">Tools: {ag.tools.slice(0, 2).join(", ")}</div>
              <div className="flex justify-between text-chronos-text-secondary">
                <span>{ag.evidence_count ?? 0} item(s)</span>
                <span>{ag.duration_ms ? `${ag.duration_ms}ms` : "—"}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Execution Trace */}
      <div className="rounded-xl border border-chronos-border bg-chronos-card overflow-hidden">
        <div className="border-b border-chronos-border px-5 py-3 text-sm font-semibold">
          Latest Execution Trace ({latestSteps.length} events)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono min-w-[680px]">
            <thead className="bg-chronos-secondary text-[10px] uppercase text-chronos-muted">
              <tr>
                <th className="px-4 py-2.5">Agent</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Tool</th>
                <th className="px-4 py-2.5">Detail</th>
                <th className="px-4 py-2.5">Duration</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-chronos-border/50">
              {latestSteps.map((st: any) => (
                <tr key={st.step_id}>
                  <td className="px-4 py-2.5 text-chronos-text">{st.agent_name}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={st.status} /></td>
                  <td className="px-4 py-2.5 text-chronos-cyan">{st.tool_name || "—"}</td>
                  <td className="px-4 py-2.5 text-chronos-text-secondary font-sans">{st.message}</td>
                  <td className="px-4 py-2.5 text-chronos-muted">{st.duration_ms != null ? `${st.duration_ms}ms` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
