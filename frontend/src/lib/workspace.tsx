"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { chronosApi } from "@/lib/api";
import type { Repository } from "@/types/chronos";

interface WorkspaceContextValue {
  repositories: Repository[];
  selectedRepoId: string;
  setSelectedRepoId: (id: string) => void;
  refreshRepositories: () => Promise<void>;
  backendStatus: {
    online: boolean;
    docker: boolean;
    graphBackend: string;
    llmProvider: string;
  };
  loadingRepos: boolean;
  repoVersion: number;
  bumpRepoVersion: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [repositories, setRepositories] = useState<Repository[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState<string>("");
  const [loadingRepos, setLoadingRepos] = useState(true);
  const [repoVersion, setRepoVersion] = useState(0);
  const [backendStatus, setBackendStatus] = useState({
    online: false,
    docker: false,
    graphBackend: "checking",
    llmProvider: "checking",
  });

  const refreshRepositories = useCallback(async () => {
    setLoadingRepos(true);
    try {
      const [repos, health] = await Promise.all([
        chronosApi.listRepositories(),
        chronosApi.health(),
      ]);
      setRepositories(repos);
      setBackendStatus({
        online: true,
        docker: health.docker_sandbox_available,
        graphBackend: health.graph_backend,
        llmProvider: health.llm_provider,
      });
      setSelectedRepoId((curr) => {
        if (curr && repos.some((r) => r.id === curr)) return curr;
        return repos[0]?.id || "";
      });
    } catch {
      setBackendStatus((prev) => ({ ...prev, online: false }));
    } finally {
      setLoadingRepos(false);
    }
  }, []);

  useEffect(() => {
    refreshRepositories();
  }, [refreshRepositories]);

  const bumpRepoVersion = useCallback(() => setRepoVersion((v) => v + 1), []);

  return (
    <WorkspaceContext.Provider
      value={{
        repositories,
        selectedRepoId,
        setSelectedRepoId,
        refreshRepositories,
        backendStatus,
        loadingRepos,
        repoVersion,
        bumpRepoVersion,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error("useWorkspace must be used inside WorkspaceProvider");
  return ctx;
}
