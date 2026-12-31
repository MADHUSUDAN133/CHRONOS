import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatPercent(val?: number | null): string {
  if (val === undefined || val === null || Number.isNaN(val)) return "—";
  return `${Math.round(val * 100)}%`;
}

export function humanizeLabel(s: string): string {
  return s.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}
