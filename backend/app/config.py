from __future__ import annotations

import os
from pathlib import Path
from typing import List, Optional
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR.parent / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "CHRONOS — Temporal Software Intelligence"
    app_version: str = "1.0.0"
    api_prefix: str = "/api"
    workspace_name: str = "CHRONOS Engineering Lab"

    # Storage paths
    data_dir: Path = DATA_DIR
    repos_dir: Path = DATA_DIR / "repos"
    worktrees_dir: Path = DATA_DIR / "worktrees"
    reports_dir: Path = DATA_DIR / "reports"
    graph_fallback_path: Path = DATA_DIR / "knowledge_graph.json"
    vector_fallback_path: Path = DATA_DIR / "evidence_index.json"
    sample_repo_dir: Path = DATA_DIR / "sample_repos" / "chronos-payments-demo"

    # Database
    database_url: str = Field(
        default=f"sqlite:///{(DATA_DIR / 'chronos.db').as_posix()}"
    )

    # Neo4j
    neo4j_uri: Optional[str] = None
    neo4j_user: str = "neo4j"
    neo4j_password: Optional[str] = None

    # Qdrant
    qdrant_url: Optional[str] = None
    qdrant_api_key: Optional[str] = None
    qdrant_collection: str = "chronos_evidence"

    # LLM Providers
    default_llm_provider: str = "auto"
    gemini_api_key: Optional[str] = None
    gemini_model: str = "gemini-2.5-flash"
    openai_api_key: Optional[str] = None
    openai_model: str = "gpt-4o-mini"
    ollama_base_url: Optional[str] = None
    ollama_model: str = "llama3.2"

    # GitHub
    github_token: Optional[str] = None

    # Security / Counterfactual Sandbox
    experiment_timeout_seconds: int = 60
    experiment_memory_limit: str = "512m"
    experiment_cpu_limit: str = "1.0"
    experiment_network_disabled: bool = True
    experiment_require_approval: bool = True
    docker_sandbox_image: str = "python:3.12-slim"

    # Ingestion limits
    max_commits_to_analyze: int = 250
    max_files_per_repo: int = 500
    max_file_bytes: int = 250_000

    # CORS
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    def ensure_directories(self) -> None:
        for d in (
            self.data_dir,
            self.repos_dir,
            self.worktrees_dir,
            self.reports_dir,
            self.sample_repo_dir.parent,
        ):
            d.mkdir(parents=True, exist_ok=True)

    def configured_llm_providers(self) -> List[str]:
        providers: List[str] = []
        if self.gemini_api_key:
            providers.append("gemini")
        if self.openai_api_key:
            providers.append("openai")
        if self.ollama_base_url:
            providers.append("ollama")
        return providers

    def active_llm_provider(self) -> str:
        available = self.configured_llm_providers()
        if self.default_llm_provider != "auto" and self.default_llm_provider in available:
            return self.default_llm_provider
        if available:
            return available[0]
        return "deterministic"


settings = Settings()
settings.ensure_directories()

# Guard against accidental secret leaking in logs
SENSITIVE_PATTERNS = (
    ".env",
    ".env.",
    "id_rsa",
    "id_ed25519",
    ".pem",
    ".key",
    ".p12",
    ".pfx",
    "credentials.json",
    "secrets.json",
    "secret.yaml",
    "secret.yml",
    "token.json",
    ".npmrc",
    ".pypirc",
)

IGNORED_DIRS = {
    ".git",
    "node_modules",
    "__pycache__",
    ".pytest_cache",
    ".venv",
    "venv",
    "env",
    "dist",
    "build",
    ".next",
    "coverage",
    ".mypy_cache",
    ".ruff_cache",
    ".tox",
    "target",
    "vendor",
}
