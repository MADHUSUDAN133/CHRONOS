"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Bot,
  FileText,
  FlaskConical,
  GitBranch,
  History,
  LayoutDashboard,
  Network,
  Radar,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  TestTube2,
} from "lucide-react";

const COMMANDS = [
  { label: "Overview Dashboard", href: "/app", group: "Navigation", icon: LayoutDashboard },
  { label: "Repositories", href: "/app/repositories", group: "Navigation", icon: GitBranch },
  { label: "Historical Memory", href: "/app/memory", group: "Intelligence", icon: History },
  { label: "Temporal Knowledge Graph", href: "/app/knowledge-graph", group: "Intelligence", icon: Network },
  { label: "Counterfactual Lab", href: "/app/counterfactual-lab", group: "Experimentation", icon: FlaskConical },
  { label: "Decision Health Monitor", href: "/app/decision-health", group: "Intelligence", icon: Activity },
  { label: "Hidden Invariant Discovery", href: "/app/invariants", group: "Intelligence", icon: Radar },
  { label: "Adversarial Verification", href: "/app/verification", group: "Verification", icon: ShieldCheck },
  { label: "Future Risk Intelligence", href: "/app/risks", group: "Verification", icon: ShieldAlert },
  { label: "Agent Control Center", href: "/app/agents", group: "Operations", icon: Bot },
  { label: "Experiment History", href: "/app/experiments", group: "Operations", icon: TestTube2 },
  { label: "Reports Center", href: "/app/reports", group: "Operations", icon: FileText },
  { label: "Settings & System Status", href: "/app/settings", group: "System", icon: Settings },
];

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMANDS;
    return COMMANDS.filter((c) => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q));
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 backdrop-blur-sm pt-20 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-chronos-border bg-[#111114] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-chronos-border px-4 py-3">
          <Search className="h-4 w-4 text-chronos-muted" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page, module, or workflow…"
            className="flex-1 bg-transparent text-sm text-chronos-text placeholder:text-chronos-muted focus:outline-none"
          />
          <kbd className="rounded border border-chronos-border bg-chronos-elevated px-1.5 py-0.5 font-mono text-[10px] text-chronos-muted">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-0.5">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-chronos-muted">No matching commands.</div>
          ) : (
            filtered.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.href}
                  onClick={() => {
                    router.push(item.href);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-chronos-text-secondary hover:bg-chronos-elevated hover:text-chronos-text transition"
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-chronos-violet" />
                    {item.label}
                  </span>
                  <span className="text-[10px] font-mono text-chronos-muted">{item.group}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
