"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { ChronosLogo } from "@/components/ChronosLogo";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/product", label: "Product" },
  { href: "/capabilities", label: "Capabilities" },
  { href: "/architecture", label: "Architecture" },
  { href: "/research", label: "Research" },
  { href: "/docs", label: "Documentation" },
];

export function MarketingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed top-0 inset-x-0 z-50 transition-all duration-200",
        scrolled
          ? "bg-[#09090B]/85 backdrop-blur-md border-b border-chronos-border"
          : "bg-transparent border-b border-transparent"
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="shrink-0">
          <ChronosLogo subtitle="SOFTWARE INTELLIGENCE" />
        </Link>

        <nav className="hidden lg:flex items-center gap-7">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-[13px] font-medium text-chronos-text-secondary hover:text-chronos-text transition"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-3">
          <Link
            href="/login"
            className="text-[13px] font-medium text-chronos-text-secondary hover:text-chronos-text px-3 py-1.5 transition"
          >
            Sign In
          </Link>
          <Link
            href="/app"
            className="inline-flex items-center gap-1.5 rounded-lg bg-chronos-violet hover:bg-[#7C3AED] text-white text-[13px] font-medium px-4 py-2 transition"
          >
            Get Started <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="lg:hidden rounded-lg border border-chronos-border bg-chronos-card p-2 text-chronos-text"
          aria-label="Toggle navigation"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-b border-chronos-border bg-[#0C0C0F] px-4 py-4 space-y-2">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm text-chronos-text-secondary hover:bg-chronos-card hover:text-chronos-text"
            >
              {link.label}
            </Link>
          ))}
          <div className="pt-3 border-t border-chronos-border flex gap-2">
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="flex-1 text-center rounded-lg border border-chronos-border px-3 py-2 text-sm text-chronos-text"
            >
              Sign In
            </Link>
            <Link
              href="/app"
              onClick={() => setMobileOpen(false)}
              className="flex-1 text-center rounded-lg bg-chronos-violet px-3 py-2 text-sm font-medium text-white"
            >
              Get Started
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

export function MarketingFooter() {
  return (
    <footer className="border-t border-chronos-border bg-[#0C0C0F]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2">
            <ChronosLogo subtitle="TEMPORAL SOFTWARE INTELLIGENCE" />
            <p className="mt-4 max-w-md text-xs text-chronos-muted leading-relaxed">
              Executable causal history and observation for software repositories.
              CHRONOS reconstructs engineering decisions, maps temporal relationships,
              runs isolated counterfactual experiments, and adversarially verifies AI claims.
            </p>
          </div>
          <div>
            <h4 className="text-xs font-mono uppercase tracking-wider text-chronos-text-secondary mb-3">
              Platform
            </h4>
            <ul className="space-y-2 text-xs text-chronos-muted">
              <li><Link href="/product" className="hover:text-chronos-text transition">Product Overview</Link></li>
              <li><Link href="/capabilities" className="hover:text-chronos-text transition">Capabilities</Link></li>
              <li><Link href="/app/counterfactual-lab" className="hover:text-chronos-text transition">Counterfactual Lab</Link></li>
              <li><Link href="/app/knowledge-graph" className="hover:text-chronos-text transition">Knowledge Graph</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-mono uppercase tracking-wider text-chronos-text-secondary mb-3">
              Research
            </h4>
            <ul className="space-y-2 text-xs text-chronos-muted">
              <li><Link href="/architecture" className="hover:text-chronos-text transition">Architecture</Link></li>
              <li><Link href="/research" className="hover:text-chronos-text transition">Methodology</Link></li>
              <li><Link href="/docs" className="hover:text-chronos-text transition">Documentation</Link></li>
              <li><Link href="/app" className="hover:text-chronos-text transition">Launch Workspace</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 pt-6 border-t border-chronos-border flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] font-mono text-chronos-muted">
          <span>CHRONOS — Temporal Software Intelligence</span>
          <span>Evidence-grounded · No fabricated claims · © {new Date().getFullYear()}</span>
        </div>
      </div>
    </footer>
  );
}
