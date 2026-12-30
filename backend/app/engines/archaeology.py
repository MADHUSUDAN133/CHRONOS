from __future__ import annotations

import ast
import json
import os
import re
import uuid
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import httpx
from git import Repo

from app.config import settings
from app.utils.security import (
    detect_language,
    is_config_file,
    is_doc_file,
    is_sensitive_path,
    is_test_file,
    redact_secrets,
    safe_local_git_path,
    validate_github_url,
)

JS_FUNC_RE = re.compile(
    r"^\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)",
    re.MULTILINE,
)
JS_CLASS_RE = re.compile(r"^\s*(?:export\s+)?class\s+([A-Za-z_][A-Za-z0-9_]*)", re.MULTILINE)
JS_CONST_ARROW_RE = re.compile(
    r"^\s*(?:export\s+)?const\s+([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(?:async\s*)?\(([^)]*)\)\s*=>",
    re.MULTILINE,
)
IMPORT_PY_RE = re.compile(r"^\s*(?:from\s+([A-Za-z0-9_\.]+)\s+import|import\s+([A-Za-z0-9_\.]+))", re.MULTILINE)
IMPORT_JS_RE = re.compile(r"""(?:import\s+.*?from\s+['"]([^'"]+)['"]|require\(['"]([^'"]+)['"]\))""")


def classify_commit(message: str, changed_files: List[str]) -> str:
    msg = (message or "").lower()
    if re.search(r"\b(decision|adr|architecture|rfc)\b", msg):
        return "decision"
    if re.search(r"\b(fix|bug|hotfix|regression|issue|incident|patch|resolve|crash|duplicate|error)\b", msg):
        return "bugfix"
    if re.search(r"\b(feat|feature|add|introduce|implement|bootstrap)\b", msg):
        return "feature"
    if re.search(r"\b(refactor|cleanup|extract|rename|simplify)\b", msg):
        return "refactor"
    if changed_files and all(is_test_file(f) for f in changed_files):
        return "test"
    if changed_files and all(is_doc_file(f) for f in changed_files):
        return "docs"
    if changed_files and all(is_config_file(f) for f in changed_files):
        return "config"
    return "chore"


def clone_github_repository(url: str, target_dir: Path, branch: Optional[str] = None) -> Tuple[Path, str, str]:
    clone_url, owner, repo_name = validate_github_url(url)
    dest = target_dir / f"{owner}__{repo_name}__{uuid.uuid4().hex[:6]}"
    kwargs: Dict[str, Any] = {"depth": min(settings.max_commits_to_analyze, 200)}
    if branch:
        kwargs["branch"] = branch
    Repo.clone_from(clone_url, dest, **kwargs)
    return dest, owner, repo_name


def fetch_github_issues_and_prs(owner: str, repo_name: str, limit: int = 20) -> List[Dict[str, Any]]:
    """Fetch public GitHub issues/PRs when accessible; gracefully returns [] if offline or rate-limited."""
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "CHRONOS-Software-Intelligence"}
    if settings.github_token:
        headers["Authorization"] = f"Bearer {settings.github_token}"
    url = f"https://api.github.com/repos/{owner}/{repo_name}/issues?state=all&per_page={min(limit, 30)}"
    try:
        with httpx.Client(timeout=8.0) as client:
            resp = client.get(url, headers=headers)
            if resp.status_code != 200:
                return []
            items = resp.json()
            out = []
            for item in items:
                if not isinstance(item, dict):
                    continue
                out.append({
                    "number": item.get("number"),
                    "title": item.get("title", ""),
                    "body": redact_secrets((item.get("body") or "")[:1200]),
                    "state": item.get("state", "unknown"),
                    "is_pr": "pull_request" in item,
                    "created_at": item.get("created_at"),
                    "closed_at": item.get("closed_at"),
                    "url": item.get("html_url"),
                    "labels": [lbl.get("name", "") for lbl in item.get("labels", []) if isinstance(lbl, dict)],
                })
            return out
    except Exception:
        return []


def extract_python_symbols(content: str, file_path: str) -> List[Dict[str, Any]]:
    symbols: List[Dict[str, Any]] = []
    try:
        tree = ast.parse(content)
    except SyntaxError:
        return symbols
    for node in tree.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            args = [a.arg for a in node.args.args]
            symbols.append({
                "file_path": file_path,
                "name": node.name,
                "kind": "function",
                "start_line": node.lineno,
                "end_line": getattr(node, "end_lineno", node.lineno),
                "signature": f"def {node.name}({', '.join(args)})",
                "docstring": (ast.get_docstring(node) or "")[:400],
                "language": "Python",
            })
        elif isinstance(node, ast.ClassDef):
            symbols.append({
                "file_path": file_path,
                "name": node.name,
                "kind": "class",
                "start_line": node.lineno,
                "end_line": getattr(node, "end_lineno", node.lineno),
                "signature": f"class {node.name}",
                "docstring": (ast.get_docstring(node) or "")[:400],
                "language": "Python",
            })
            for sub in node.body:
                if isinstance(sub, (ast.FunctionDef, ast.AsyncFunctionDef)):
                    args = [a.arg for a in sub.args.args]
                    symbols.append({
                        "file_path": file_path,
                        "name": f"{node.name}.{sub.name}",
                        "kind": "method",
                        "start_line": sub.lineno,
                        "end_line": getattr(sub, "end_lineno", sub.lineno),
                        "signature": f"def {sub.name}({', '.join(args)})",
                        "docstring": (ast.get_docstring(sub) or "")[:300],
                        "language": "Python",
                    })
    return symbols


def extract_generic_symbols(content: str, file_path: str, language: str) -> List[Dict[str, Any]]:
    symbols: List[Dict[str, Any]] = []
    if language not in ("TypeScript", "JavaScript", "Go", "Rust", "Java"):
        return symbols
    for m in JS_FUNC_RE.finditer(content):
        line = content[: m.start()].count("\n") + 1
        symbols.append({
            "file_path": file_path,
            "name": m.group(1),
            "kind": "function",
            "start_line": line,
            "end_line": line + 5,
            "signature": f"function {m.group(1)}({m.group(2).strip()})",
            "docstring": "",
            "language": language,
        })
    for m in JS_CONST_ARROW_RE.finditer(content):
        line = content[: m.start()].count("\n") + 1
        symbols.append({
            "file_path": file_path,
            "name": m.group(1),
            "kind": "function",
            "start_line": line,
            "end_line": line + 5,
            "signature": f"const {m.group(1)} = ({m.group(2).strip()}) => ...",
            "docstring": "",
            "language": language,
        })
    for m in JS_CLASS_RE.finditer(content):
        line = content[: m.start()].count("\n") + 1
        symbols.append({
            "file_path": file_path,
            "name": m.group(1),
            "kind": "class",
            "start_line": line,
            "end_line": line + 10,
            "signature": f"class {m.group(1)}",
            "docstring": "",
            "language": language,
        })
    return symbols


def extract_dependencies(root: Path) -> List[Dict[str, Any]]:
    deps: List[Dict[str, Any]] = []
    req = root / "requirements.txt"
    if req.exists():
        for raw in req.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = raw.strip()
            if not line or line.startswith("#"):
                continue
            m = re.match(r"^([A-Za-z0-9_.\-]+)\s*([=<>!~]+.+)?$", line)
            if m:
                deps.append({
                    "name": m.group(1),
                    "version": (m.group(2) or "").strip() or "unspecified",
                    "ecosystem": "pypi",
                    "source_file": "requirements.txt",
                })
    pkg = root / "package.json"
    if pkg.exists():
        try:
            data = json.loads(pkg.read_text(encoding="utf-8", errors="ignore"))
            for section in ("dependencies", "devDependencies"):
                for name, ver in (data.get(section) or {}).items():
                    deps.append({
                        "name": name,
                        "version": str(ver),
                        "ecosystem": "npm",
                        "section": section,
                        "source_file": "package.json",
                    })
        except Exception:
            pass
    pyproj = root / "pyproject.toml"
    if pyproj.exists():
        txt = pyproj.read_text(encoding="utf-8", errors="ignore")
        for m in re.finditer(r'["\']([A-Za-z0-9_.\-]+)([=<>!~]+[^"\']+)["\']', txt):
            deps.append({
                "name": m.group(1),
                "version": m.group(2),
                "ecosystem": "pypi",
                "source_file": "pyproject.toml",
            })
    return deps[:120]


def analyze_repository(
    repo_path: Path,
    max_commits: int = 120,
    owner: str = "local",
    repo_name: Optional[str] = None,
    source_type: str = "local",
    source_url: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Deterministic Repository Archaeology Engine (Module 1).
    Extracts git commits, diffs, branches, tags, files, languages, functions, imports,
    dependencies, docs, and tests while strictly excluding sensitive files.
    """
    repo_path = safe_local_git_path(str(repo_path))
    git_repo = Repo(repo_path)

    branches: List[str] = []
    try:
        branches = [b.name for b in git_repo.branches][:30]
    except Exception:
        pass
    default_branch = "main"
    try:
        if not git_repo.head.is_detached:
            default_branch = git_repo.active_branch.name
        elif branches:
            default_branch = branches[0]
    except Exception:
        pass

    tags: List[str] = []
    try:
        tags = [t.name for t in git_repo.tags][:40]
    except Exception:
        pass

    tag_map: Dict[str, List[str]] = {}
    for t in getattr(git_repo, "tags", []):
        try:
            tag_map.setdefault(t.commit.hexsha, []).append(t.name)
        except Exception:
            pass

    commits_data: List[Dict[str, Any]] = []
    func_touch_counts: Counter[Tuple[str, str]] = Counter()
    latest_commit_sha = None
    try:
        raw_commits = list(git_repo.iter_commits(max_count=min(max_commits, settings.max_commits_to_analyze)))
    except Exception:
        raw_commits = []

    if raw_commits:
        latest_commit_sha = raw_commits[0].hexsha

    for c in raw_commits:
        parents = [p.hexsha for p in c.parents]
        changed_files: List[Dict[str, Any]] = []
        file_names: List[str] = []
        insertions = 0
        deletions = 0
        diff_chunks: List[str] = []

        try:
            stats = c.stats.files
            for fpath, fstat in stats.items():
                norm = fpath.replace("\\", "/")
                if is_sensitive_path(norm):
                    continue
                ins = int(fstat.get("insertions", 0))
                dels = int(fstat.get("deletions", 0))
                insertions += ins
                deletions += dels
                file_names.append(norm)
                changed_files.append({
                    "path": norm,
                    "insertions": ins,
                    "deletions": dels,
                    "language": detect_language(norm),
                })
        except Exception:
            pass

        try:
            if c.parents:
                diffs = c.parents[0].diff(c, create_patch=True)
            else:
                diffs = c.diff(None, create_patch=True)
            for d in diffs[:12]:
                p = (d.b_path or d.a_path or "").replace("\\", "/")
                if not p or is_sensitive_path(p):
                    continue
                try:
                    raw_patch = d.diff.decode("utf-8", errors="ignore") if isinstance(d.diff, (bytes, bytearray)) else str(d.diff or "")
                except Exception:
                    raw_patch = ""
                if raw_patch:
                    diff_chunks.append(f"diff --git a/{p} b/{p}\n{redact_secrets(raw_patch[:4000])}")
        except Exception:
            pass

        msg = redact_secrets((c.message or "").strip())
        summary = msg.splitlines()[0][:240] if msg else "(no commit message)"
        committed_at = datetime.fromtimestamp(c.committed_date, tz=timezone.utc).isoformat()
        commits_data.append({
            "sha": c.hexsha,
            "short_sha": c.hexsha[:8],
            "author_name": c.author.name or "Unknown",
            "author_email": c.author.email or "",
            "message": msg,
            "summary": summary,
            "committed_at": committed_at,
            "parents": parents,
            "changed_files": changed_files,
            "changed_file_paths": file_names,
            "insertions": insertions,
            "deletions": deletions,
            "diff_preview": "\n\n".join(diff_chunks)[:14000],
            "tags": tag_map.get(c.hexsha, []),
            "classification": classify_commit(msg, file_names),
        })

    # Walk current working tree safely
    file_tree: List[Dict[str, Any]] = []
    lang_counter: Counter[str] = Counter()
    test_files: List[str] = []
    doc_files: List[str] = []
    all_symbols: List[Dict[str, Any]] = []
    imports_list: List[Dict[str, Any]] = []
    readme_text = ""
    docs_contents: Dict[str, str] = {}

    file_count = 0
    for dirpath, dirnames, filenames in os.walk(repo_path):
        dirnames[:] = [d for d in sorted(dirnames) if not is_sensitive_path(d) and d not in {".git"}]
        for fname in sorted(filenames):
            if file_count >= settings.max_files_per_repo:
                break
            full = Path(dirpath) / fname
            rel = full.relative_to(repo_path).as_posix()
            if is_sensitive_path(rel):
                continue
            try:
                size = full.stat().st_size
            except OSError:
                continue
            lang = detect_language(rel)
            if lang != "Other":
                lang_counter[lang] += 1
            is_test = is_test_file(rel)
            is_doc = is_doc_file(rel)
            if is_test:
                test_files.append(rel)
            if is_doc:
                doc_files.append(rel)
            file_tree.append({
                "path": rel,
                "size": size,
                "language": lang,
                "is_test": is_test,
                "is_doc": is_doc,
                "is_config": is_config_file(rel),
            })
            file_count += 1

            if size <= settings.max_file_bytes and lang in ("Python", "TypeScript", "JavaScript", "Go", "Rust", "Java", "Markdown", "JSON", "TOML"):
                try:
                    content = full.read_text(encoding="utf-8", errors="ignore")
                except Exception:
                    continue
                if rel.lower() in ("readme.md", "readme.rst"):
                    readme_text = redact_secrets(content[:2500])
                if is_doc:
                    docs_contents[rel] = redact_secrets(content[:3000])
                if lang == "Python":
                    syms = extract_python_symbols(content, rel)
                    all_symbols.extend(syms)
                    for m in IMPORT_PY_RE.finditer(content):
                        mod = m.group(1) or m.group(2)
                        if mod:
                            imports_list.append({"source_file": rel, "target_module": mod, "language": "Python"})
                elif lang in ("TypeScript", "JavaScript"):
                    syms = extract_generic_symbols(content, rel, lang)
                    all_symbols.extend(syms)
                    for m in IMPORT_JS_RE.finditer(content):
                        mod = m.group(1) or m.group(2)
                        if mod:
                            imports_list.append({"source_file": rel, "target_module": mod, "language": lang})

    # Map function introduction & modification commits from commit history
    for sym in all_symbols:
        fpath = sym["file_path"]
        sname = sym["name"].split(".")[-1]
        intro_sha = None
        last_mod_sha = None
        touches = 0
        # commits_data is newest -> oldest
        for c in commits_data:
            if fpath in c["changed_file_paths"]:
                touches += 1
                if last_mod_sha is None:
                    last_mod_sha = c["sha"]
                if sname in c["diff_preview"] or sname in c["message"]:
                    intro_sha = c["sha"]
        sym["introduced_commit"] = intro_sha or (last_mod_sha or latest_commit_sha)
        sym["last_modified_commit"] = last_mod_sha or latest_commit_sha
        sym["change_count"] = max(1, touches)
        func_touch_counts[(fpath, sym["name"])] = max(1, touches)

    # Optionally fetch GitHub issues/PRs for GitHub repos
    github_issues: List[Dict[str, Any]] = []
    if source_type == "github" and owner and repo_name:
        github_issues = fetch_github_issues_and_prs(owner, repo_name)

    dependencies = extract_dependencies(repo_path)
    total_lang = sum(lang_counter.values()) or 1
    languages_pct = {k: round((v / total_lang) * 100, 1) for k, v in lang_counter.most_common(10)}

    return {
        "name": repo_name or repo_path.name,
        "owner": owner,
        "source_type": source_type,
        "source_url": source_url,
        "local_path": str(repo_path),
        "default_branch": default_branch,
        "latest_commit": latest_commit_sha,
        "branches": branches,
        "tags": tags,
        "languages": languages_pct,
        "dependencies": dependencies,
        "test_files": test_files,
        "doc_files": doc_files,
        "docs_contents": docs_contents,
        "file_tree": file_tree,
        "imports": imports_list[:250],
        "readme_summary": readme_text,
        "commits": commits_data,
        "symbols": all_symbols[:400],
        "github_issues": github_issues,
        "total_commits": len(commits_data),
        "total_files": len(file_tree),
        "total_functions": len(all_symbols),
    }
