from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Iterable, Optional
from urllib.parse import urlparse
import shutil

from app.config import IGNORED_DIRS, SENSITIVE_PATTERNS


def is_sensitive_path(path_str: str) -> bool:
    """Return True if a file path appears to hold secrets, keys, or generated artifacts."""
    norm = path_str.replace("\\", "/").lower()
    parts = [p for p in norm.split("/") if p]
    if any(p in IGNORED_DIRS for p in parts):
        return True
    name = parts[-1] if parts else ""
    if name == ".env" or name.startswith(".env."):
        return True
    for pattern in SENSITIVE_PATTERNS:
        if pattern.startswith(".") and name.endswith(pattern):
            return True
        if name == pattern:
            return True
    if "secret" in name and name.endswith((".json", ".yaml", ".yml", ".toml", ".ini", ".cfg")):
        return True
    return False


def validate_github_url(url: str) -> tuple[str, str, str]:
    """Validate and normalize a GitHub repository URL -> (clone_url, owner, repo)."""
    if not url or not isinstance(url, str):
        raise ValueError("GitHub URL is required.")
    parsed = urlparse(url.strip())
    if parsed.scheme not in ("https", "http"):
        raise ValueError("Only http/https GitHub URLs are supported.")
    if parsed.netloc.lower() not in ("github.com", "www.github.com"):
        raise ValueError("URL must point to github.com.")
    parts = [p for p in parsed.path.strip("/").split("/") if p]
    if len(parts) < 2:
        raise ValueError("GitHub URL must include owner and repository name.")
    owner = re.sub(r"[^A-Za-z0-9_.-]", "", parts[0])
    repo = re.sub(r"\.git$", "", parts[1])
    repo = re.sub(r"[^A-Za-z0-9_.-]", "", repo)
    if not owner or not repo:
        raise ValueError("Invalid GitHub owner or repository name.")
    return f"https://github.com/{owner}/{repo}.git", owner, repo


def redact_secrets(text: str) -> str:
    """Redact common API key/token patterns from text before storing or displaying."""
    if not text:
        return text
    patterns = [
        (r"(AIza[0-9A-Za-z\-_]{20,})", "[REDACTED_GEMINI_KEY]"),
        (r"(sk-[0-9A-Za-z\-_]{20,})", "[REDACTED_OPENAI_KEY]"),
        (r"(ghp_[0-9A-Za-z]{20,})", "[REDACTED_GITHUB_TOKEN]"),
        (r"(github_pat_[0-9A-Za-z_]{20,})", "[REDACTED_GITHUB_TOKEN]"),
        (r"(?i)(api[_-]?key|secret|password|token)\s*[:=]\s*['\"]?([A-Za-z0-9\-_\.]{12,})['\"]?", r"\1=[REDACTED]"),
    ]
    out = text
    for pat, repl in patterns:
        out = re.sub(pat, repl, out)
    return out


def is_docker_available() -> bool:
    """Check quickly whether docker binary is installed (without blocking on daemon hangs)."""
    return shutil.which("docker") is not None


def safe_local_git_path(path_str: str) -> Path:
    """Validate that a local path exists and contains a .git directory, blocking system roots."""
    if not path_str:
        raise ValueError("Local repository path is required.")
    p = Path(path_str).expanduser().resolve()
    if not p.exists() or not p.is_dir():
        raise ValueError(f"Directory does not exist: {p}")
    # Block filesystem roots and obvious OS directories
    forbidden = {"/", "C:\\", "C:\\Windows", "C:\\Program Files", "C:\\Program Files (x86)", "/etc", "/usr", "/bin", "/System"}
    if str(p) in forbidden or len(p.parts) <= 2:
        raise ValueError("Refusing to ingest a restricted system or root directory.")
    if not (p / ".git").exists():
        raise ValueError(f"Directory is not a Git repository (missing .git): {p}")
    return p


def detect_language(file_path: str) -> str:
    ext_map = {
        ".py": "Python",
        ".ts": "TypeScript",
        ".tsx": "TypeScript",
        ".js": "JavaScript",
        ".jsx": "JavaScript",
        ".mjs": "JavaScript",
        ".go": "Go",
        ".rs": "Rust",
        ".java": "Java",
        ".kt": "Kotlin",
        ".rb": "Ruby",
        ".php": "PHP",
        ".cs": "C#",
        ".cpp": "C++",
        ".c": "C",
        ".h": "C/C++",
        ".sql": "SQL",
        ".yaml": "YAML",
        ".yml": "YAML",
        ".json": "JSON",
        ".toml": "TOML",
        ".md": "Markdown",
        ".sh": "Shell",
        ".dockerfile": "Docker",
    }
    p = Path(file_path)
    if p.name.lower() == "dockerfile":
        return "Docker"
    return ext_map.get(p.suffix.lower(), "Other")


def is_test_file(file_path: str) -> bool:
    norm = file_path.replace("\\", "/").lower()
    name = Path(norm).name
    if any(seg in ("test", "tests", "__tests__", "spec", "specs") for seg in norm.split("/")):
        return True
    return (
        name.startswith("test_")
        or name.endswith("_test.py")
        or name.endswith(".test.ts")
        or name.endswith(".test.tsx")
        or name.endswith(".spec.ts")
        or name.endswith(".test.js")
        or name.endswith("_test.go")
    )


def is_doc_file(file_path: str) -> bool:
    norm = file_path.replace("\\", "/").lower()
    name = Path(norm).name
    return name.endswith((".md", ".rst", ".adoc")) or "docs/" in norm


def is_config_file(file_path: str) -> bool:
    name = Path(file_path).name.lower()
    return name in {
        "pyproject.toml",
        "requirements.txt",
        "package.json",
        "tsconfig.json",
        "docker-compose.yml",
        "docker-compose.yaml",
        "dockerfile",
        "go.mod",
        "cargo.toml",
        "config.py",
        "settings.py",
        "config.yaml",
        "config.yml",
        "config.json",
    }
