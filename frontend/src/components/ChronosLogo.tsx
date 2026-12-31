"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface ChronosLogoProps {
  compact?: boolean;
  subtitle?: string;
  className?: string;
}

export function ChronosLogo({ compact = false, subtitle, className }: ChronosLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        width="30"
        height="30"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-label="CHRONOS logo symbol"
      >
        <rect width="32" height="32" rx="8" fill="#111114" stroke="#27272A" strokeWidth="1.2" />
        <circle
          cx="16"
          cy="16"
          r="9.5"
          stroke="#38BDF8"
          strokeOpacity="0.32"
          strokeWidth="1.1"
          strokeDasharray="2 2.2"
        />
        <line x1="16" y1="16" x2="9.2" y2="10.2" stroke="#8B5CF6" strokeWidth="1.4" />
        <line x1="16" y1="16" x2="23" y2="10.8" stroke="#38BDF8" strokeWidth="1.4" />
        <line x1="16" y1="16" x2="10.8" y2="23" stroke="#38BDF8" strokeWidth="1.4" strokeOpacity="0.7" />
        <line x1="16" y1="16" x2="22.6" y2="22.2" stroke="#8B5CF6" strokeWidth="1.4" />
        <circle cx="9.2" cy="10.2" r="2.2" fill="#8B5CF6" />
        <circle cx="23" cy="10.8" r="2.2" fill="#38BDF8" />
        <circle cx="10.8" cy="23" r="1.9" fill="#38BDF8" fillOpacity="0.8" />
        <circle cx="22.6" cy="22.2" r="2.2" fill="#8B5CF6" />
        <circle cx="16" cy="16" r="3.4" fill="url(#chronosGrad)" />
        <defs>
          <linearGradient id="chronosGrad" x1="12.6" y1="12.6" x2="19.4" y2="19.4" gradientUnits="userSpaceOnUse">
            <stop stopColor="#8B5CF6" />
            <stop offset="1" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
      </svg>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="text-[15px] font-semibold tracking-[0.12em] text-chronos-text">
            CHRONOS
          </span>
          {subtitle && (
            <span className="mt-1 text-[9px] font-mono tracking-[0.16em] uppercase text-chronos-muted">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
