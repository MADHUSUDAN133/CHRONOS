"use client";

import React from "react";
import { AlertCircle, Inbox, RefreshCw } from "lucide-react";
import { cn, humanizeLabel } from "@/lib/utils";

const STATUS_STYLE_MAP: Record<string, string> = {
  verified: "bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/30",
  historically_supported: "bg-[#38BDF8]/10 text-[#38BDF8] border-[#38BDF8]/30",
  healthy: "bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/30",
  completed: "bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/30",
  explicitly_documented: "bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/30",
  passed: "bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/30",
  low: "bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/30",
  partially_supported: "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30",
  review_recommended: "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30",
  completed_static_only: "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30",
  awaiting_approval: "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30",
  strongly_inferred: "bg-[#38BDF8]/10 text-[#38BDF8] border-[#38BDF8]/30",
  weakly_inferred: "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30",
  moderate: "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30",
  elevated: "bg-[#F59E0B]/10 text-[#F59E0B] border-[#F59E0B]/30",
  contradicted: "bg-[#EF4444]/10 text-[#EF4444] border-[#EF4444]/30",
  potentially_outdated: "bg-[#EF4444]/10 text-[#EF4444] border-[#EF4444]/30",
  error: "bg-[#EF4444]/10 text-[#EF4444] border-[#EF4444]/30",
  failed: "bg-[#EF4444]/10 text-[#EF4444] border-[#EF4444]/30",
  high: "bg-[#EF4444]/10 text-[#EF4444] border-[#EF4444]/30",
  rejected: "bg-[#EF4444]/10 text-[#EF4444] border-[#EF4444]/30",
  running: "bg-[#8B5CF6]/15 text-[#8B5CF6] border-[#8B5CF6]/35",
  unverified: "bg-chronos-elevated text-chronos-text-secondary border-chronos-border",
  unknown: "bg-chronos-elevated text-chronos-text-secondary border-chronos-border",
  idle: "bg-chronos-elevated text-chronos-muted border-chronos-border",
  insufficient_evidence: "bg-chronos-elevated text-chronos-text-secondary border-chronos-border",
};

export function StatusBadge({ status, label, className }: { status: string; label?: string; className?: string }) {
  const key = (status || "unknown").toLowerCase();
  const style = STATUS_STYLE_MAP[key] || "bg-chronos-elevated text-chronos-text-secondary border-chronos-border";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium font-mono whitespace-nowrap",
        style,
        className
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-85" />
      {label || humanizeLabel(status)}
    </span>
  );
}

export function ConfidenceIndicator({ value, compact = false }: { value: number; compact?: boolean }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  const color = pct >= 75 ? "bg-[#22C55E]" : pct >= 50 ? "bg-[#38BDF8]" : "bg-[#F59E0B]";
  return (
    <div className="inline-flex items-center gap-2 min-w-[78px]">
      <div className="h-1.5 w-14 rounded-full bg-chronos-elevated overflow-hidden">
        <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${pct}%` }} />
      </div>
      <span className={cn("font-mono text-[11px] text-chronos-text-secondary", compact && "text-[10px]")}>
        {pct}%
      </span>
    </div>
  );
}

export function LoadingSkeleton({ rows = 4, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("space-y-3 animate-pulse", className)}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-14 rounded-lg bg-chronos-card border border-chronos-border" />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-chronos-border bg-chronos-card/50 px-6 py-12 text-center">
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-chronos-elevated border border-chronos-border text-chronos-muted">
        <Inbox className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-medium text-chronos-text">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-chronos-muted leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/5 px-6 py-10 text-center">
      <AlertCircle className="h-6 w-6 text-[#EF4444] mb-2" />
      <p className="text-sm font-medium text-chronos-text">Unable to load data</p>
      <p className="mt-1 max-w-lg text-xs text-chronos-text-secondary font-mono">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-chronos-elevated border border-chronos-border px-3 py-1.5 text-xs text-chronos-text hover:border-chronos-violet transition"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </button>
      )}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold tracking-[-0.04em] text-chronos-text">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm font-light text-chronos-text-secondary leading-relaxed">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>}
    </div>
  );
}
