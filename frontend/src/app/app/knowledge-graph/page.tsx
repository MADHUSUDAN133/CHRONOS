"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Background,
  Controls,
  Edge,
  MarkerType,
  MiniMap,
  Node,
  ReactFlow,
  useEdgesState,
  useNodesState,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Filter, RefreshCw, Search, Terminal, X } from "lucide-react";
import { StatusBadge } from "@/components/ui/Primitives";
import { chronosApi } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace";
import { cn } from "@/lib/utils";
import type { GraphEdgeData, GraphNodeData } from "@/types/chronos";

const NODE_COLORS: Record<string, string> = {
  Repository: "#F4F4F5",
  Decision: "#8B5CF6",
  Bug: "#EF4444",
  Commit: "#38BDF8",
  File: "#60A5FA",
  Function: "#EC4899",
  Class: "#F472B6",
  Test: "#22C55E",
  Dependency: "#F59E0B",
  Invariant: "#A78BFA",
  Experiment: "#14B8A6",
  Issue: "#FB7185",
  PullRequest: "#818CF8",
  Evidence: "#A1A1AA",
};

function layoutGraphNodes(rawNodes: GraphNodeData[], rawEdges: GraphEdgeData[]): Node[] {
  // Deterministic radial cluster layout by node type so the graph looks rich & legible immediately (Ref 2 inspired)
  const grouped: Record<string, GraphNodeData[]> = {};
  for (const n of rawNodes) {
    (grouped[n.type] ||= []).push(n);
  }
  const cx = 540;
  const cy = 340;
  const ringMap: Record<string, { r: number; startAngle: number; sweep: number }> = {
    Repository: { r: 0, startAngle: 0, sweep: 0 },
    Decision: { r: 155, startAngle: -Math.PI * 0.85, sweep: Math.PI * 1.1 },
    Bug: { r: 210, startAngle: Math.PI * 0.35, sweep: Math.PI * 0.6 },
    Invariant: { r: 225, startAngle: -Math.PI * 0.25, sweep: Math.PI * 0.55 },
    Experiment: { r: 270, startAngle: Math.PI * 0.95, sweep: Math.PI * 0.35 },
    File: { r: 300, startAngle: 0, sweep: Math.PI * 2 },
    Test: { r: 350, startAngle: Math.PI * 0.6, sweep: Math.PI * 0.7 },
    Dependency: { r: 360, startAngle: -Math.PI * 0.95, sweep: Math.PI * 0.55 },
    Function: { r: 425, startAngle: -Math.PI * 0.3, sweep: Math.PI * 1.3 },
    Class: { r: 430, startAngle: Math.PI * 1.0, sweep: Math.PI * 0.6 },
    Commit: { r: 475, startAngle: 0, sweep: Math.PI * 2 },
  };

  const out: Node[] = [];
  for (const [type, list] of Object.entries(grouped)) {
    const cfg = ringMap[type] || { r: 380, startAngle: 0, sweep: Math.PI * 2 };
    list.forEach((n, idx) => {
      let x = cx;
      let y = cy;
      if (cfg.r > 0) {
        const denom = Math.max(1, cfg.sweep >= Math.PI * 1.99 ? list.length : Math.max(1, list.length - 1));
        const angle = cfg.startAngle + (idx / denom) * cfg.sweep;
        const jitter = ((idx % 3) - 1) * 18;
        x = cx + Math.cos(angle) * (cfg.r + jitter);
        y = cy + Math.sin(angle) * (cfg.r * 0.8 + jitter);
      }
      const color = NODE_COLORS[n.type] || "#38BDF8";
      out.push({
        id: n.id,
        position: { x, y },
        data: { label: n.label, raw: n },
        style: {
          background: "#0C0C0F",
          color: "#F4F4F5",
          border: `1.6px solid ${color}`,
          borderRadius: n.type === "Repository" ? "14px" : "999px",
          padding: n.type === "Repository" ? "8px 14px" : "5px 10px",
          fontSize: n.type === "Repository" ? "12px" : "10px",
          fontFamily: "var(--font-jetbrains), monospace",
          boxShadow: `0 0 18px ${color}26`,
          maxWidth: 165,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        },
      });
    });
  }
  return out;
}

export default function KnowledgeGraphPage() {
  const { selectedRepoId, repoVersion } = useWorkspace();
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [rawNodes, setRawNodes] = useState<GraphNodeData[]>([]);
  const [rawEdges, setRawEdges] = useState<GraphEdgeData[]>([]);
  const [nodeTypes, setNodeTypes] = useState<string[]>([]);
  const [edgeTypes, setEdgeTypes] = useState<string[]>([]);
  const [activeNodeTypes, setActiveNodeTypes] = useState<string[]>([]);
  const [activeEdgeTypes, setActiveEdgeTypes] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [backendLabel, setBackendLabel] = useState("local_persistent");
  const [stats, setStats] = useState<{ returned_nodes: number; returned_edges: number; truncated: boolean }>({
    returned_nodes: 0,
    returned_edges: 0,
    truncated: false,
  });
  const [selectedNode, setSelectedNode] = useState<GraphNodeData | null>(null);
  const [leftOpen, setLeftOpen] = useState(true);
  const [loading, setLoading] = useState(false);

  const loadGraph = useCallback(async (focusId?: string) => {
    setLoading(true);
    try {
      const res = await chronosApi.getGraph({
        repo_id: selectedRepoId || undefined,
        search: search.trim() || undefined,
        node_types: activeNodeTypes.length ? activeNodeTypes : undefined,
        edge_types: activeEdgeTypes.length ? activeEdgeTypes : undefined,
        focus_node_id: focusId,
        max_nodes: 120,
      });
      setBackendLabel(res.backend);
      setRawNodes(res.nodes);
      setRawEdges(res.edges);
      setNodeTypes(res.available_node_types || []);
      setEdgeTypes(res.available_edge_types || []);
      setStats({
        returned_nodes: res.stats.returned_nodes,
        returned_edges: res.stats.returned_edges,
        truncated: res.stats.truncated,
      });
      const laidOut = layoutGraphNodes(res.nodes, res.edges);
      setNodes(laidOut);
      setEdges(
        res.edges.map((e) => {
          const isInferred = e.epistemic_type === "inferred_causal";
          const isExp = e.epistemic_type === "experimentally_supported";
          const stroke = isExp ? "#22C55E" : isInferred ? "#F59E0B" : "#8B5CF6";
          return {
            id: e.id,
            source: e.source,
            target: e.target,
            label: e.type,
            animated: isExp,
            style: {
              stroke,
              strokeWidth: isExp ? 2 : 1.15,
              strokeDasharray: isInferred ? "4 3" : undefined,
              opacity: 0.72,
            },
            labelStyle: { fill: "#71717A", fontSize: 8, fontFamily: "var(--font-jetbrains), monospace" },
            labelBgStyle: { fill: "#09090B", fillOpacity: 0.8 },
            markerEnd: { type: MarkerType.ArrowClosed, color: stroke, width: 12, height: 12 },
          };
        })
      );
    } finally {
      setLoading(false);
    }
  }, [selectedRepoId, search, activeNodeTypes, activeEdgeTypes, setNodes, setEdges]);

  useEffect(() => {
    loadGraph();
  }, [selectedRepoId, repoVersion, activeNodeTypes, activeEdgeTypes]);

  const toggleNodeType = (t: string) =>
    setActiveNodeTypes((curr) => (curr.includes(t) ? curr.filter((x) => x !== t) : [...curr, t]));
  const toggleEdgeType = (t: string) =>
    setActiveEdgeTypes((curr) => (curr.includes(t) ? curr.filter((x) => x !== t) : [...curr, t]));

  const connectedEdges = useMemo(() => {
    if (!selectedNode) return [];
    return rawEdges.filter((e) => e.source === selectedNode.id || e.target === selectedNode.id);
  }, [selectedNode, rawEdges]);

  const nodeLabelMap = useMemo(
    () => Object.fromEntries(rawNodes.map((n) => [n.id, n.label])),
    [rawNodes]
  );

  return (
    <div className="relative flex h-[calc(100vh-56px)] w-full overflow-hidden bg-[#09090B]">
      {/* Left Explorer / Filters Panel (Ref 2 inspired) */}
      {leftOpen && (
        <aside className="w-[248px] shrink-0 border-r border-chronos-border bg-[#0C0C0F] flex flex-col z-10 overflow-y-auto">
          <div className="flex items-center justify-between border-b border-chronos-border px-3.5 py-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono text-chronos-violet">
              <Filter className="h-3.5 w-3.5" /> Explorer &amp; Filters
            </span>
            <button onClick={() => setLeftOpen(false)} className="text-chronos-muted hover:text-chronos-text">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="p-3 space-y-4">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-chronos-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && loadGraph()}
                placeholder="Search nodes…"
                className="w-full rounded-lg border border-chronos-border bg-chronos-bg pl-8 pr-2.5 py-1.5 text-xs text-chronos-text placeholder:text-chronos-muted focus:border-chronos-violet focus:outline-none"
              />
            </div>

            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-chronos-muted mb-2">Node Types</div>
              <div className="space-y-1">
                {nodeTypes.filter((t) => ["Repository", "Decision", "Bug", "Commit", "File", "Function", "Test", "Invariant", "Experiment", "Dependency"].includes(t)).map((t) => {
                  const active = activeNodeTypes.includes(t);
                  const color = NODE_COLORS[t] || "#38BDF8";
                  return (
                    <button
                      key={t}
                      onClick={() => toggleNodeType(t)}
                      className={cn(
                        "w-full flex items-center justify-between rounded px-2 py-1 text-xs font-mono transition",
                        active ? "bg-chronos-elevated text-chronos-text" : "text-chronos-text-secondary hover:bg-chronos-card"
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                        {t}
                      </span>
                      {active && <span className="text-[10px] text-chronos-cyan">on</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-chronos-muted mb-2">Edge Epistemology</div>
              <div className="space-y-1 text-[11px] font-mono text-chronos-text-secondary">
                <div className="flex items-center gap-2"><span className="h-0.5 w-4 bg-[#8B5CF6]" /> observed (solid)</div>
                <div className="flex items-center gap-2"><span className="h-0.5 w-4 border-t border-dashed border-[#F59E0B]" /> inferred causal</div>
                <div className="flex items-center gap-2"><span className="h-0.5 w-4 bg-[#22C55E]" /> experimentally supported</div>
              </div>
            </div>

            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-chronos-muted mb-2">Relationships</div>
              <div className="flex flex-wrap gap-1">
                {edgeTypes.slice(0, 10).map((et) => (
                  <button
                    key={et}
                    onClick={() => toggleEdgeType(et)}
                    className={cn(
                      "rounded border px-1.5 py-0.5 text-[9px] font-mono transition",
                      activeEdgeTypes.includes(et)
                        ? "border-chronos-cyan bg-chronos-cyan/15 text-chronos-cyan"
                        : "border-chronos-border bg-chronos-bg text-chronos-muted hover:text-chronos-text"
                    )}
                  >
                    {et}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => {
                setActiveNodeTypes([]);
                setActiveEdgeTypes([]);
                setSearch("");
                setSelectedNode(null);
                setTimeout(() => loadGraph(), 20);
              }}
              className="w-full rounded-lg border border-chronos-border bg-chronos-card hover:bg-chronos-elevated py-1.5 text-xs font-mono text-chronos-text-secondary transition"
            >
              Reset Filters
            </button>
          </div>
        </aside>
      )}

      {/* Main Graph Canvas */}
      <div className="relative flex-1 min-w-0">
        {/* Top floating status strip */}
        <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between pointer-events-none">
          <div className="flex items-center gap-2 pointer-events-auto">
            {!leftOpen && (
              <button
                onClick={() => setLeftOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-chronos-border bg-[#111114]/90 backdrop-blur px-3 py-1.5 text-xs font-mono text-chronos-text hover:border-chronos-violet"
              >
                <Filter className="h-3.5 w-3.5" /> Filters
              </button>
            )}
            <div className="rounded-lg border border-chronos-border bg-[#111114]/90 backdrop-blur px-3 py-1.5 text-[11px] font-mono text-chronos-text-secondary">
              <span className="text-chronos-text">{stats.returned_nodes}</span> nodes ·{" "}
              <span className="text-chronos-text">{stats.returned_edges}</span> edges ·{" "}
              <span className="text-[#22C55E]">{backendLabel === "neo4j" ? "Neo4j Live" : "Local Graph"}</span>
            </div>
          </div>

          <button
            onClick={() => loadGraph()}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg border border-chronos-border bg-[#111114]/90 backdrop-blur px-3 py-1.5 text-xs font-mono text-chronos-text hover:border-chronos-cyan"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>

        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={(_, node) => setSelectedNode((node.data as any)?.raw || null)}
          fitView
          minZoom={0.25}
          maxZoom={2}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="#27272A" gap={28} size={1} />
          <Controls position="bottom-right" />
          <MiniMap
            position="bottom-right"
            style={{ marginBottom: 120 }}
            nodeColor={(n) => {
              const raw = (n.data as any)?.raw as GraphNodeData | undefined;
              return NODE_COLORS[raw?.type || ""] || "#38BDF8";
            }}
            maskColor="rgba(9, 9, 11, 0.78)"
          />
        </ReactFlow>

        {/* Bottom-left Floating Query Bar (Ref 2 inspired) */}
        <div className="absolute bottom-4 left-4 z-10 flex items-center gap-2 rounded-lg border border-[#38BDF8]/40 bg-[#111114]/95 backdrop-blur px-3 py-1.5 shadow-xl">
          <Terminal className="h-3.5 w-3.5 text-[#38BDF8]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadGraph()}
            placeholder="Query subgraph (e.g. retry, ledger)…"
            className="w-48 sm:w-64 bg-transparent text-xs font-mono text-chronos-text placeholder:text-chronos-muted focus:outline-none"
          />
          <button
            onClick={() => loadGraph()}
            className="rounded bg-[#38BDF8]/15 border border-[#38BDF8]/40 px-2 py-0.5 text-[10px] font-mono text-[#38BDF8] hover:bg-[#38BDF8]/25"
          >
            Run
          </button>
        </div>
      </div>

      {/* Right Node Inspector */}
      {selectedNode && (
        <aside className="w-[300px] shrink-0 border-l border-chronos-border bg-[#0C0C0F] p-4 overflow-y-auto z-10">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <span
                className="inline-block rounded px-2 py-0.5 text-[10px] font-mono uppercase mb-1.5"
                style={{
                  backgroundColor: `${NODE_COLORS[selectedNode.type] || "#38BDF8"}20`,
                  color: NODE_COLORS[selectedNode.type] || "#38BDF8",
                }}
              >
                {selectedNode.type}
              </span>
              <h2 className="text-sm font-semibold text-chronos-text break-words">{selectedNode.label}</h2>
            </div>
            <button onClick={() => setSelectedNode(null)} className="text-chronos-muted hover:text-chronos-text">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-3">
            <StatusBadge status={selectedNode.verification_status} />
          </div>

          <button
            onClick={() => loadGraph(selectedNode.id)}
            className="w-full mb-4 rounded-lg border border-chronos-violet/40 bg-chronos-violet/15 py-1.5 text-xs font-mono text-chronos-text hover:bg-chronos-violet/25 transition"
          >
            Focus Neighborhood
          </button>

          <div className="border-t border-chronos-border pt-3 mb-4">
            <div className="text-[10px] font-mono uppercase tracking-wider text-chronos-muted mb-2">Properties</div>
            <div className="space-y-1.5 text-[11px] font-mono">
              {Object.entries(selectedNode.properties || {}).slice(0, 8).map(([k, v]) => (
                <div key={k} className="rounded bg-chronos-bg border border-chronos-border px-2 py-1.5">
                  <div className="text-chronos-muted text-[9px] uppercase">{k}</div>
                  <div className="text-chronos-text-secondary break-words">{typeof v === "object" ? JSON.stringify(v) : String(v)}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-chronos-border pt-3">
            <div className="text-[10px] font-mono uppercase tracking-wider text-chronos-muted mb-2">
              Connected Edges ({connectedEdges.length})
            </div>
            <div className="space-y-1.5">
              {connectedEdges.slice(0, 12).map((e) => {
                const other = e.source === selectedNode.id ? nodeLabelMap[e.target] || e.target : nodeLabelMap[e.source] || e.source;
                return (
                  <div key={e.id} className="rounded bg-chronos-bg border border-chronos-border px-2.5 py-2 text-[10px] font-mono">
                    <div className="flex items-center justify-between text-chronos-cyan">
                      <span>{e.type}</span>
                      <span className="text-chronos-muted">{Math.round(e.confidence * 100)}%</span>
                    </div>
                    <div className="text-chronos-text truncate mt-0.5">{other}</div>
                    <div className="text-chronos-muted mt-0.5">epistemic: {e.epistemic_type}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
