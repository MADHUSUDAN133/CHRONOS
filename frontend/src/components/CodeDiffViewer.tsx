"use client";

import React, { useMemo, useState } from "react";
import { Columns2, Rows3 } from "lucide-react";
import { cn } from "@/lib/utils";

interface DiffViewerProps {
  diff?: string;
  originalCode?: string;
  modifiedCode?: string;
  fileName?: string;
  defaultMode?: "split" | "unified";
}

export function CodeDiffViewer({
  diff = "",
  originalCode,
  modifiedCode,
  fileName,
  defaultMode = "split",
}: DiffViewerProps) {
  const [mode, setMode] = useState<"split" | "unified">(defaultMode);

  const lines = useMemo(() => (diff || "").split("\n"), [diff]);

  const splitPairs = useMemo(() => {
    if (originalCode !== undefined && modifiedCode !== undefined && (originalCode || modifiedCode)) {
      const left = originalCode.split("\n");
      const right = modifiedCode.split("\n");
      const maxLen = Math.max(left.length, right.length);
      const pairs: Array<{ ln: number; l: string; r: string; changed: boolean }> = [];
      for (let i = 0; i < Math.min(maxLen, 220); i++) {
        const l = left[i] ?? "";
        const r = right[i] ?? "";
        pairs.push({ ln: i + 1, l, r, changed: l !== r });
      }
      return pairs;
    }
    // Parse unified diff into side-by-side rows
    const pairs: Array<{ ln: number; l: string; r: string; lType: "del" | "ctx" | "hdr"; rType: "add" | "ctx" | "hdr" }> = [];
    let rowNum = 1;
    let i = 0;
    while (i < lines.length) {
      const ln = lines[i];
      if (ln.startsWith("diff --git") || ln.startsWith("index ") || ln.startsWith("---") || ln.startsWith("+++") || ln.startsWith("@@")) {
        pairs.push({ ln: 0, l: ln, r: "", lType: "hdr", rType: "hdr" });
        i++;
      } else if (ln.startsWith("-")) {
        const dels: string[] = [];
        const adds: string[] = [];
        while (i < lines.length && lines[i].startsWith("-")) {
          dels.push(lines[i].slice(1));
          i++;
        }
        while (i < lines.length && lines[i].startsWith("+")) {
          adds.push(lines[i].slice(1));
          i++;
        }
        const m = Math.max(dels.length, adds.length);
        for (let k = 0; k < m; k++) {
          pairs.push({
            ln: rowNum++,
            l: dels[k] ?? "",
            r: adds[k] ?? "",
            lType: dels[k] !== undefined ? "del" : "ctx",
            rType: adds[k] !== undefined ? "add" : "ctx",
          });
        }
      } else if (ln.startsWith("+")) {
        pairs.push({ ln: rowNum++, l: "", r: ln.slice(1), lType: "ctx", rType: "add" });
        i++;
      } else {
        pairs.push({ ln: rowNum++, l: ln.slice(1), r: ln.slice(1), lType: "ctx", rType: "ctx" });
        i++;
      }
    }
    return pairs;
  }, [lines, originalCode, modifiedCode]);

  const additions = lines.filter((l) => l.startsWith("+") && !l.startsWith("+++")).length;
  const deletions = lines.filter((l) => l.startsWith("-") && !l.startsWith("---")).length;

  return (
    <div className="rounded-xl border border-chronos-border bg-chronos-secondary overflow-hidden">
      <div className="flex items-center justify-between border-b border-chronos-border bg-chronos-card px-3.5 py-2">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-mono text-xs text-chronos-text truncate">
            {fileName || "unified.diff"}
          </span>
          {(additions > 0 || deletions > 0) && (
            <div className="flex items-center gap-1.5 font-mono text-[11px]">
              <span className="text-[#22C55E]">+{additions}</span>
              <span className="text-[#EF4444]">-{deletions}</span>
            </div>
          )}
        </div>
        <div className="inline-flex rounded-md border border-chronos-border bg-chronos-bg p-0.5">
          <button
            onClick={() => setMode("split")}
            className={cn(
              "inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition",
              mode === "split" ? "bg-chronos-elevated text-chronos-text" : "text-chronos-muted hover:text-chronos-text"
            )}
          >
            <Columns2 className="h-3 w-3" /> Split
          </button>
          <button
            onClick={() => setMode("unified")}
            className={cn(
              "inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition",
              mode === "unified" ? "bg-chronos-elevated text-chronos-text" : "text-chronos-muted hover:text-chronos-text"
            )}
          >
            <Rows3 className="h-3 w-3" /> Unified
          </button>
        </div>
      </div>

      <div className="overflow-x-auto max-h-[520px] overflow-y-auto font-mono text-[12px] leading-5">
        {!diff && !originalCode && !modifiedCode ? (
          <div className="p-6 text-center text-xs text-chronos-muted">No diff content available.</div>
        ) : mode === "unified" ? (
          <table className="w-full border-collapse">
            <tbody>
              {lines.map((line, idx) => {
                const isAdd = line.startsWith("+") && !line.startsWith("+++");
                const isDel = line.startsWith("-") && !line.startsWith("---");
                const isHdr = line.startsWith("@@") || line.startsWith("diff --git");
                return (
                  <tr
                    key={idx}
                    className={cn(
                      isAdd && "bg-[#22C55E]/10 text-[#86EFAC]",
                      isDel && "bg-[#EF4444]/10 text-[#FCA5A5]",
                      isHdr && "bg-[#38BDF8]/10 text-[#38BDF8]",
                      !isAdd && !isDel && !isHdr && "text-chronos-text-secondary"
                    )}
                  >
                    <td className="w-10 select-none border-r border-chronos-border/60 px-2 text-right text-[10px] text-chronos-muted">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-0.5 whitespace-pre">{line || " "}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <table className="w-full border-collapse table-fixed min-w-[680px]">
            <tbody>
              {splitPairs.map((row: any, idx) => {
                const isHeader = row.lType === "hdr";
                if (isHeader) {
                  return (
                    <tr key={idx} className="bg-[#38BDF8]/10 text-[#38BDF8]">
                      <td colSpan={4} className="px-3 py-1 text-[11px] whitespace-pre truncate border-y border-chronos-border/60">
                        {row.l}
                      </td>
                    </tr>
                  );
                }
                const leftDel = row.lType === "del" || row.changed;
                const rightAdd = row.rType === "add" || row.changed;
                return (
                  <tr key={idx} className="border-b border-chronos-border/20">
                    <td className="w-9 select-none px-1.5 text-right text-[10px] text-chronos-muted border-r border-chronos-border/50">
                      {row.ln || ""}
                    </td>
                    <td
                      className={cn(
                        "w-1/2 px-2.5 py-0.5 whitespace-pre overflow-hidden text-ellipsis border-r border-chronos-border/70",
                        leftDel ? "bg-[#EF4444]/12 text-[#FCA5A5]" : "text-chronos-text-secondary"
                      )}
                    >
                      {row.l || " "}
                    </td>
                    <td className="w-9 select-none px-1.5 text-right text-[10px] text-chronos-muted border-r border-chronos-border/50">
                      {row.ln || ""}
                    </td>
                    <td
                      className={cn(
                        "w-1/2 px-2.5 py-0.5 whitespace-pre overflow-hidden text-ellipsis",
                        rightAdd ? "bg-[#22C55E]/12 text-[#86EFAC]" : "text-chronos-text-secondary"
                      )}
                    >
                      {row.r || " "}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
