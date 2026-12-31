"use client";

import React, { useEffect, useState } from "react";
import { Cpu, Database, Lock, RefreshCw } from "lucide-react";
import { ErrorState, LoadingSkeleton, PageHeader, StatusBadge } from "@/components/ui/Primitives";
import { chronosApi } from "@/lib/api";

export default function SettingsPage() {
  const [status, setStatus] = useState<Record<string, any> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    chronosApi
      .getSettingsStatus()
      .then(setStatus)
      .catch((e: any) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingSkeleton rows={4} />;
  if (error || !status) return <ErrorState message={error || "Unable to fetch backend settings."} onRetry={load} />;

  return (
    <div>
      <PageHeader
        title="Settings & System Status"
        subtitle="Live backend status for databases, AI providers, GitHub integration, and counterfactual sandbox security. API secrets are never displayed."
        actions={
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-lg border border-chronos-border bg-chronos-card hover:bg-chronos-elevated px-3 py-1.5 text-xs font-mono"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh Status
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-chronos-border bg-chronos-card p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-chronos-cyan">
            <Database className="h-4 w-4" /> Data Layer Connections
          </div>
          {[
            { name: "Relational DB", info: status.databases?.relational?.label, ok: status.databases?.relational?.connected },
            { name: "Knowledge Graph", info: `${status.databases?.graph?.backend} (${status.databases?.graph?.node_count} nodes, ${status.databases?.graph?.edge_count} edges)`, ok: true },
            { name: "Vector Evidence Store", info: `${status.databases?.vector?.backend} (${status.databases?.vector?.indexed_documents} docs)`, ok: true },
          ].map((db) => (
            <div key={db.name} className="flex items-center justify-between rounded-lg border border-chronos-border bg-chronos-bg px-3.5 py-2.5 text-xs">
              <div>
                <div className="font-medium text-chronos-text">{db.name}</div>
                <div className="font-mono text-[11px] text-chronos-muted">{db.info}</div>
              </div>
              <StatusBadge status={db.ok ? "verified" : "unverified"} label={db.ok ? "Active" : "Offline"} />
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-chronos-border bg-chronos-card p-5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-chronos-violet">
            <Cpu className="h-4 w-4" /> AI Providers (Keys Redacted)
          </div>
          <div className="text-xs font-mono text-chronos-text-secondary">
            Active Provider: <span className="text-chronos-cyan">{status.llm?.active_provider}</span>
          </div>
          {["gemini", "openai", "ollama"].map((p) => (
            <div key={p} className="flex items-center justify-between rounded-lg border border-chronos-border bg-chronos-bg px-3.5 py-2.5 text-xs">
              <div>
                <div className="font-medium capitalize text-chronos-text">{p}</div>
                <div className="font-mono text-[11px] text-chronos-muted">model: {status.llm?.[p]?.model}</div>
              </div>
              <StatusBadge
                status={status.llm?.[p]?.configured ? "verified" : "unverified"}
                label={status.llm?.[p]?.configured ? "Configured" : "Not Set"}
              />
            </div>
          ))}
          <p className="text-[11px] text-chronos-muted">{status.llm?.mode_note}</p>
        </div>

        <div className="rounded-xl border border-chronos-border bg-chronos-card p-5 space-y-3 lg:col-span-2">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#22C55E]">
            <Lock className="h-4 w-4" /> Counterfactual Sandbox Security Policy
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
            <div className="rounded-lg border border-chronos-border bg-chronos-bg p-3">
              <div className="text-chronos-muted text-[10px]">DOCKER SANDBOX</div>
              <div className={status.security?.docker_available ? "text-[#22C55E] mt-1" : "text-[#F59E0B] mt-1"}>
                {status.security?.docker_available ? "Available" : "Unavailable (diff-only)"}
              </div>
            </div>
            <div className="rounded-lg border border-chronos-border bg-chronos-bg p-3">
              <div className="text-chronos-muted text-[10px]">NETWORK ACCESS</div>
              <div className="text-chronos-text mt-1">{status.security?.network_disabled ? "Disabled" : "Restricted"}</div>
            </div>
            <div className="rounded-lg border border-chronos-border bg-chronos-bg p-3">
              <div className="text-chronos-muted text-[10px]">RESOURCE CAPS</div>
              <div className="text-chronos-text mt-1">{status.security?.cpu_limit} CPU · {status.security?.memory_limit} · {status.security?.timeout_seconds}s</div>
            </div>
            <div className="rounded-lg border border-chronos-border bg-chronos-bg p-3">
              <div className="text-chronos-muted text-[10px]">APPROVAL GATE</div>
              <div className="text-[#22C55E] mt-1">{status.security?.require_approval ? "Required" : "Optional"}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
