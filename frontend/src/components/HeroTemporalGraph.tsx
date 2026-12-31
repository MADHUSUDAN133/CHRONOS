"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bug,
  CheckCircle2,
  FlaskConical,
  GitBranch,
  GitCommit,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const NODES = [
  { id: "c1", x: 96, y: 82, label: "v0.1 · init", color: "#38BDF8", kind: "commit", sha: "a19f02b4", detail: "Bootstrap payment_service.py and pytest test harness." },
  { id: "c2", x: 245, y: 112, label: "DEC_001 · retry", color: "#8B5CF6", kind: "decision", sha: "4e81cd19", detail: "Introduce bounded exponential backoff retry for INC-104 upstream timeouts." },
  { id: "c3", x: 392, y: 74, label: "fix #42 · ledger", color: "#EF4444", kind: "bug", sha: "9c32fa08", detail: "Prevent duplicate and mixed-case currency entries after payment retry." },
  { id: "c4", x: 476, y: 184, label: "v0.4 · config", color: "#38BDF8", kind: "commit", sha: "d7441e90", detail: "Tighten gateway timeout and flag MULTI_WORKER_MODE = True." },
  { id: "cf", x: 306, y: 274, label: "cf/no-retry", color: "#22C55E", kind: "experiment", sha: "isolated", detail: "Counterfactual branch: isolate payment_service.py with retry_payment removed." },
  { id: "fn", x: 132, y: 232, label: "charge_card()", color: "#F59E0B", kind: "function", sha: "AST:L32", detail: "Invokes retry_payment() and posts synchronized row to ledger_service." },
];

const EDGES = [
  { from: "c1", to: "c2", color: "#38BDF8", dashed: false },
  { from: "c2", to: "c3", color: "#8B5CF6", dashed: false },
  { from: "c3", to: "c4", color: "#38BDF8", dashed: false },
  { from: "c1", to: "fn", color: "#52525B", dashed: false },
  { from: "c2", to: "fn", color: "#8B5CF6", dashed: false },
  { from: "c2", to: "cf", color: "#22C55E", dashed: true },
  { from: "fn", to: "cf", color: "#22C55E", dashed: true },
  { from: "c3", to: "cf", color: "#EF4444", dashed: true },
];

export function HeroTemporalGraph() {
  const [activeId, setActiveId] = useState<string>("c2");
  const activeNode = NODES.find((n) => n.id === activeId) || NODES[1];
  const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));

  return (
    <div className="relative rounded-2xl border border-chronos-border bg-[#0C0C0F]/95 overflow-hidden shadow-[0_24px_80px_-24px_rgba(139,92,246,0.28)]">
      {/* Window chrome bar */}
      <div className="flex items-center justify-between border-b border-chronos-border px-4 py-2.5 bg-[#111114]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#27272A]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#27272A]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#27272A]" />
          </div>
          <span className="h-3.5 w-px bg-chronos-border" />
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-chronos-text-secondary truncate">
            <GitBranch className="h-3 w-3 text-chronos-cyan shrink-0" />
            <span>chronos-payments-demo</span>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-2.5 py-0.5 text-[9px] font-mono uppercase tracking-[0.14em] text-chronos-violet shrink-0">
          <Sparkles className="h-2.5 w-2.5" /> Interactive
        </span>
      </div>

      {/* Graph canvas */}
      <div className="relative h-[360px] sm:h-[400px] chronos-dot-bg">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 46% 36%, rgba(139,92,246,0.12), transparent 52%), radial-gradient(circle at 60% 78%, rgba(56,189,248,0.08), transparent 45%)",
          }}
        />

        <svg viewBox="0 0 560 350" className="relative w-full h-full">
          {EDGES.map((e, i) => {
            const a = byId[e.from];
            const b = byId[e.to];
            const isHighlighted = e.from === activeId || e.to === activeId;
            return (
              <motion.line
                key={i}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={isHighlighted ? e.color : "#27272A"}
                strokeWidth={isHighlighted ? 2.4 : 1.3}
                strokeDasharray={e.dashed ? "5 4" : undefined}
                initial={{ opacity: 0.25 }}
                animate={{ opacity: isHighlighted ? 0.95 : 0.55 }}
                transition={{ duration: 0.4, delay: i * 0.04 }}
              />
            );
          })}

          {NODES.map((n) => {
            const isActive = n.id === activeId;
            return (
              <g
                key={n.id}
                onClick={() => setActiveId(n.id)}
                className="cursor-pointer group"
              >
                {isActive && (
                  <motion.circle
                    cx={n.x}
                    cy={n.y}
                    r={24}
                    fill={n.color}
                    fillOpacity={0.14}
                    stroke={n.color}
                    strokeOpacity={0.45}
                    strokeWidth={1.1}
                    animate={{ scale: [1, 1.18, 1] }}
                    transition={{ repeat: Infinity, duration: 2.8, ease: "easeInOut" }}
                  />
                )}
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={isActive ? 11 : 8}
                  fill="#09090B"
                  stroke={n.color}
                  strokeWidth={isActive ? 2.8 : 2}
                />
                <circle cx={n.x} cy={n.y} r={isActive ? 3.5 : 2.6} fill={n.color} />
                <text
                  x={n.x}
                  y={n.y + 25}
                  textAnchor="middle"
                  fill={isActive ? "#F4F4F5" : "#A1A1AA"}
                  fontSize="10.5"
                  fontWeight={isActive ? "600" : "400"}
                  fontFamily="var(--font-jetbrains), monospace"
                >
                  {n.label}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Bottom-left quick selector pills */}
        <div className="hidden sm:flex items-center gap-1.5 absolute bottom-4 left-4">
          {NODES.slice(0, 4).map((n) => (
            <button
              key={n.id}
              onClick={() => setActiveId(n.id)}
              className={`h-1.5 rounded-full transition-all ${
                activeId === n.id ? "w-6" : "w-2 bg-chronos-border hover:bg-chronos-muted"
              }`}
              style={activeId === n.id ? { backgroundColor: n.color } : undefined}
              aria-label={`Inspect ${n.label}`}
            />
          ))}
        </div>

        {/* Floating evidence inspection card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeNode.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22 }}
            className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-4 sm:bottom-4 sm:w-[300px] rounded-xl border border-chronos-border bg-[#0C0C0F]/95 backdrop-blur-md p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 font-mono text-[11px] text-chronos-text font-medium">
                {activeNode.kind === "experiment" ? (
                  <FlaskConical className="h-3.5 w-3.5 text-[#22C55E]" />
                ) : activeNode.kind === "bug" ? (
                  <Bug className="h-3.5 w-3.5 text-[#EF4444]" />
                ) : activeNode.kind === "decision" ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-[#8B5CF6]" />
                ) : (
                  <GitCommit className="h-3.5 w-3.5 text-[#38BDF8]" />
                )}
                <span>{activeNode.label}</span>
              </div>
              <span className="rounded bg-chronos-elevated px-1.5 py-0.5 text-[9px] font-mono text-chronos-muted">
                {activeNode.sha}
              </span>
            </div>
            <p className="text-[12px] text-chronos-text-secondary leading-relaxed">
              {activeNode.detail}
            </p>
            <div className="mt-3 flex items-center justify-between text-[10px] font-mono border-t border-chronos-border pt-2">
              <span className="text-chronos-muted">Click nodes to traverse history</span>
              <span className="inline-flex items-center gap-1 text-[#22C55E]">
                <CheckCircle2 className="h-3 w-3" /> traced
              </span>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
