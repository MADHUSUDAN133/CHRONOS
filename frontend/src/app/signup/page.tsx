"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { ChronosLogo } from "@/components/ChronosLogo";

export default function SignupPage() {
  const router = useRouter();
  const [workspace, setWorkspace] = useState("CHRONOS Engineering Lab");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push("/app");
  };

  return (
    <div className="min-h-screen bg-chronos-bg flex flex-col items-center justify-center px-4 chronos-grid-bg">
      <div className="w-full max-w-md rounded-2xl border border-chronos-border bg-chronos-card p-8">
        <Link href="/" className="inline-block mb-6">
          <ChronosLogo subtitle="WORKSPACE SETUP" />
        </Link>
        <h1 className="text-2xl font-semibold text-chronos-text">Create workspace</h1>
        <p className="mt-1 text-xs text-chronos-text-secondary">
          Launch your local temporal software intelligence environment.
        </p>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-mono text-chronos-text-secondary mb-1.5">Workspace Name</label>
            <input
              type="text"
              value={workspace}
              onChange={(e) => setWorkspace(e.target.value)}
              required
              className="w-full rounded-lg border border-chronos-border bg-chronos-bg px-3 py-2 text-sm text-chronos-text focus:border-chronos-violet focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-mono text-chronos-text-secondary mb-1.5">Email</label>
            <input
              type="email"
              placeholder="developer@organization.dev"
              required
              className="w-full rounded-lg border border-chronos-border bg-chronos-bg px-3 py-2 text-sm text-chronos-text placeholder:text-chronos-muted focus:border-chronos-violet focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-chronos-violet hover:bg-[#7C3AED] text-white text-sm font-medium py-2.5 transition"
          >
            Launch Workspace <ArrowRight className="h-4 w-4" />
          </button>
        </form>
        <p className="mt-5 text-center text-xs text-chronos-muted">
          Already have a workspace? <Link href="/login" className="text-chronos-cyan hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
