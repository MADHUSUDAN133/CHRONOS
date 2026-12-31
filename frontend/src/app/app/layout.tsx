"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Bell,
  BookOpen,
  Bot,
  ChevronLeft,
  ChevronRight,
  FileText,
  FlaskConical,
  GitBranch,
  History,
  LayoutDashboard,
  Menu,
  Network,
  Radar,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  TestTube2,
  X,
} from "lucide-react";
import { ChronosLogo } from "@/components/ChronosLogo";
import { CommandPalette } from "@/components/CommandPalette";
import { WorkspaceProvider, useWorkspace } from "@/lib/workspace";
import { cn } from "@/lib/utils";

const MAIN_NAV = [
  { href: "/app", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/app/repositories", label: "Repositories", icon: GitBranch },
  { href: "/app/memory", label: "Historical Memory", icon: History },
  { href: "/app/knowledge-graph", label: "Knowledge Graph", icon: Network },
  { href: "/app/counterfactual-lab", label: "Counterfactual Lab", icon: FlaskConical },
];

const INTEL_NAV = [
  { href: "/app/decision-health", label: "Decision Health", icon: Activity },
  { href: "/app/invariants", label: "Hidden Invariants", icon: Radar },
  { href: "/app/verification", label: "Verification", icon: ShieldCheck },
  { href: "/app/risks", label: "Risk Intelligence", icon: ShieldAlert },
];

const OPS_NAV = [
  { href: "/app/agents", label: "Agents", icon: Bot },
  { href: "/app/experiments", label: "Experiments", icon: TestTube2 },
  { href: "/app/reports", label: "Reports", icon: FileText },
];

const PAGE_TITLES: Record<string, string> = {
  "/app": "Engineering Intelligence",
  "/app/repositories": "Repository Explorer",
  "/app/memory": "Historical Memory",
  "/app/knowledge-graph": "Temporal Knowledge Graph",
  "/app/counterfactual-lab": "Counterfactual Code Laboratory",
  "/app/decision-health": "Decision Health Monitor",
  "/app/invariants": "Hidden Invariant Discovery",
  "/app/verification": "Adversarial Verification",
  "/app/risks": "Future Risk Intelligence",
  "/app/agents": "Agent Control Center",
  "/app/experiments": "Experiment History",
  "/app/reports": "Reports Center",
  "/app/settings": "Settings",
};

function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { repositories, selectedRepoId, setSelectedRepoId, backendStatus } = useWorkspace();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");

  const pageTitle =
    PAGE_TITLES[pathname] ||
    (pathname.startsWith("/app/repositories/") ? "Repository Detail" : "CHRONOS");

  const isGraphPage = pathname === "/app/knowledge-graph";

  const renderGroup = (label: string, items: typeof MAIN_NAV) => (
    <div className="space-y-0.5">
      {!collapsed && (
        <div className="px-3 pt-4 pb-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-chronos-muted">
          {label}
        </div>
      )}
      {items.map((item) => {
        const Icon = item.icon;
        const active = isActive(item.href, item.exact);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            title={collapsed ? item.label : undefined}
            className={cn(
              "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition border",
              active
                ? "bg-chronos-violet/15 text-chronos-text border-chronos-violet/35"
                : "text-chronos-text-secondary border-transparent hover:bg-chronos-elevated/70 hover:text-chronos-text",
              collapsed && "justify-center px-2"
            )}
          >
            <Icon className={cn("h-4 w-4 shrink-0", active ? "text-chronos-violet" : "text-chronos-muted group-hover:text-chronos-text")} />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </div>
  );

  const sidebarBody = (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-14 items-center border-b border-chronos-border px-3", collapsed ? "justify-center" : "justify-between")}>
        <Link href="/" className="min-w-0">
          <ChronosLogo compact={collapsed} />
        </Link>
        {!collapsed && (
          <button
            onClick={() => setCollapsed(true)}
            className="hidden lg:flex h-6 w-6 items-center justify-center rounded border border-chronos-border text-chronos-muted hover:text-chronos-text"
            aria-label="Collapse sidebar"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {collapsed && (
        <button
          onClick={() => setCollapsed(false)}
          className="hidden lg:flex mx-auto mt-2 h-6 w-6 items-center justify-center rounded border border-chronos-border text-chronos-muted hover:text-chronos-text"
          aria-label="Expand sidebar"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      )}

      <nav className="flex-1 overflow-y-auto px-2 py-2 space-y-1">
        {renderGroup("Core", MAIN_NAV)}
        {renderGroup("Intelligence", INTEL_NAV)}
        {renderGroup("Operations", OPS_NAV)}
      </nav>

      <div className="border-t border-chronos-border px-2 py-2.5 space-y-0.5">
        <Link
          href="/app/settings"
          onClick={() => setMobileOpen(false)}
          className={cn(
            "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition",
            isActive("/app/settings")
              ? "bg-chronos-violet/15 text-chronos-text"
              : "text-chronos-text-secondary hover:bg-chronos-elevated/70 hover:text-chronos-text",
            collapsed && "justify-center px-2"
          )}
        >
          <Settings className="h-4 w-4 shrink-0 text-chronos-muted" />
          {!collapsed && <span>Settings</span>}
        </Link>
        <Link
          href="/docs"
          className={cn(
            "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-chronos-text-secondary hover:bg-chronos-elevated/70 hover:text-chronos-text transition",
            collapsed && "justify-center px-2"
          )}
        >
          <BookOpen className="h-4 w-4 shrink-0 text-chronos-muted" />
          {!collapsed && <span>Documentation</span>}
        </Link>
        {!collapsed && (
          <div className="mt-2 rounded-lg border border-chronos-border bg-chronos-bg px-2.5 py-2 flex items-center justify-between text-[10px] font-mono">
            <span className="flex items-center gap-1.5 text-chronos-text-secondary">
              <span className={cn("h-1.5 w-1.5 rounded-full", backendStatus.online ? "bg-[#22C55E]" : "bg-[#EF4444]")} />
              {backendStatus.online ? "API Connected" : "API Offline"}
            </span>
            <span className="text-chronos-muted">{backendStatus.docker ? "Docker ✓" : "Diff-only"}</span>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-chronos-bg text-chronos-text overflow-hidden">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 border-r border-chronos-border bg-chronos-sidebar transition-all duration-200",
          collapsed ? "w-[64px]" : "w-[232px]"
        )}
      >
        {sidebarBody}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-[248px] bg-chronos-sidebar border-r border-chronos-border h-full">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-3.5 right-3 rounded border border-chronos-border p-1 text-chronos-muted"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarBody}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-chronos-border bg-chronos-secondary px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg border border-chronos-border bg-chronos-card p-1.5 text-chronos-text"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="hidden sm:inline font-mono text-chronos-muted">CHRONOS</span>
              <span className="hidden sm:inline text-chronos-border">/</span>
              <span className="font-medium text-chronos-text truncate">{pageTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {repositories.length > 0 && (
              <select
                value={selectedRepoId}
                onChange={(e) => setSelectedRepoId(e.target.value)}
                aria-label="Active repository"
                className="hidden sm:block max-w-[190px] rounded-lg border border-chronos-border bg-chronos-card px-2.5 py-1.5 text-xs font-mono text-chronos-text focus:border-chronos-violet focus:outline-none"
              >
                {repositories.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}{r.is_sample ? " (sample)" : ""}
                  </option>
                ))}
              </select>
            )}

            <button
              onClick={() => setCmdOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-chronos-border bg-chronos-card hover:bg-chronos-elevated px-2.5 py-1.5 text-xs text-chronos-muted transition"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Search…</span>
              <kbd className="hidden md:inline rounded border border-chronos-border bg-chronos-bg px-1 font-mono text-[10px]">
                Ctrl K
              </kbd>
            </button>

            <div className="relative">
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="rounded-lg border border-chronos-border bg-chronos-card hover:bg-chronos-elevated p-1.5 text-chronos-text-secondary transition"
                aria-label="System notifications"
              >
                <Bell className="h-4 w-4" />
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-chronos-border bg-[#111114] p-3 shadow-2xl z-40">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-chronos-muted mb-2">
                    Environment Status
                  </div>
                  <div className="space-y-2 text-xs text-chronos-text-secondary">
                    <div className="rounded-lg border border-chronos-border bg-chronos-card p-2.5">
                      <div className="font-medium text-chronos-text">
                        Backend: {backendStatus.online ? "Online" : "Offline"}
                      </div>
                      <div className="text-[11px] text-chronos-muted mt-0.5 font-mono">
                        Graph: {backendStatus.graphBackend} · LLM: {backendStatus.llmProvider}
                      </div>
                    </div>
                    {!backendStatus.docker && backendStatus.online && (
                      <div className="rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-2.5 text-[11px] text-[#F59E0B]">
                        Docker is not detected on host. Counterfactual experiments run isolated diff &amp; static impact analysis only.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Workspace Body */}
        <main className={cn("flex-1 overflow-y-auto", isGraphPage ? "p-0 overflow-hidden" : "p-4 sm:p-6")}>
          {isGraphPage ? (
            children
          ) : (
            <div className="mx-auto max-w-[1440px]">{children}</div>
          )}
        </main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceProvider>
      <DashboardShell>{children}</DashboardShell>
    </WorkspaceProvider>
  );
}
