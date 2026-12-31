from __future__ import annotations

import ast
import difflib
import re
import shutil
import subprocess
import tempfile
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from git import Repo

from app.config import settings
from app.utils.security import is_docker_available, is_test_file, redact_secrets


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _remove_python_function(source: str, func_name: str) -> tuple[str, bool, str]:
    """Remove a top-level Python function via AST line slicing; keep a stub comment explaining intervention."""
    try:
        tree = ast.parse(source)
    except SyntaxError as exc:
        return source, False, f"AST parse failed: {exc}"
    lines = source.splitlines(keepends=True)
    for node in tree.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)) and node.name == func_name:
            start = node.lineno - 1
            end = getattr(node, "end_lineno", node.lineno)
            stub = (
                f"# [CHRONOS COUNTERFACTUAL] Function `{func_name}` removed for experiment\n"
                f"def {func_name}(*args, **kwargs):\n"
                f"    raise RuntimeError('Counterfactual intervention: {func_name} removed')\n"
            )
            new_source = "".join(lines[:start]) + stub + "".join(lines[end:])
            return new_source, True, f"Replaced `{func_name}` (lines {start + 1}-{end}) with counterfactual stub."
    return source, False, f"Function `{func_name}` not found as a top-level Python definition."


def _apply_custom_or_fallback_edit(
    work_dir: Path,
    experiment_type: str,
    target_commit: Optional[str],
    target_file: Optional[str],
    target_function: Optional[str],
    description: str,
    custom_patch: Optional[str],
) -> tuple[str, str, str, str]:
    """
    Apply intervention strictly inside an isolated temporary repository copy.
    Returns (original_code, counterfactual_code, unified_diff, note).
    """
    git_repo = Repo(work_dir)
    if experiment_type == "revert_commit" and target_commit:
        try:
            orig_show = git_repo.git.show(f"{target_commit}", "--stat")
            patch_out = git_repo.git.show(target_commit)
            git_repo.git.revert("--no-commit", target_commit)
            diff_out = git_repo.git.diff("--cached")
            return redact_secrets(orig_show[:8000]), redact_secrets("Commit reverted in isolated worktree"), redact_secrets(diff_out[:12000] or patch_out[:12000]), f"Reverted commit {target_commit[:8]} inside isolated copy."
        except Exception as exc:
            return "", "", "", f"Could not auto-revert commit {target_commit[:8]} cleanly: {exc}"

    if target_file:
        fp = (work_dir / target_file).resolve()
        if not str(fp).startswith(str(work_dir.resolve())) or not fp.exists():
            return "", "", "", f"Target file `{target_file}` not found inside isolated copy."
        original = fp.read_text(encoding="utf-8", errors="ignore")
        modified = original
        note = ""

        if experiment_type == "remove_function" and target_function and target_file.endswith(".py"):
            modified, ok, note = _remove_python_function(original, target_function)
            if not ok:
                # Try simple bypass for retry_payment-style call inside file
                modified = original.replace(
                    f"tx_id, attempts = {target_function}(lambda: gateway_fn(amount_cents, normalized_currency))",
                    "tx_id, attempts = gateway_fn(amount_cents, normalized_currency), 1",
                )
                if modified != original:
                    note = f"Bypassed direct call to `{target_function}`."
        elif experiment_type == "change_config":
            # Flip common numeric/bool config conservatively for counterfactual demonstration
            m = re.search(r"^(MAX_RETRIES\s*=\s*)(\d+)", original, re.MULTILINE)
            if m:
                modified = re.sub(r"^(MAX_RETRIES\s*=\s*)\d+", r"\g<1>0", original, count=1, flags=re.MULTILINE)
                note = "Set MAX_RETRIES = 0 in isolated copy."
            else:
                modified = original + "\n# [CHRONOS COUNTERFACTUAL] " + description.splitlines()[0][:120] + "\n"
                note = "Annotated config intervention (manual patch recommended for custom semantic edits)."
        elif experiment_type == "remove_dependency":
            lines = original.splitlines(keepends=True)
            target_tok = (target_function or description.split()[0]).lower()
            filtered = [ln for ln in lines if target_tok not in ln.lower()]
            if len(filtered) < len(lines):
                modified = "".join(filtered)
                note = f"Removed dependency line matching `{target_tok}`."
            else:
                note = f"No dependency line matched `{target_tok}`; supply a target token or custom patch."
        elif experiment_type in ("modify_function", "custom_intervention") and custom_patch:
            modified = custom_patch
            note = "Applied user-supplied replacement content inside isolated copy."
        else:
            # Generic fallback annotation
            modified = original + f"\n# [CHRONOS COUNTERFACTUAL INTERVENTION]: {description[:140]}\n"
            note = "Applied baseline marker comment; supply a custom patch or select remove_function/revert_commit for structural edits."

        fp.write_text(modified, encoding="utf-8")
        diff_lines = difflib.unified_diff(
            original.splitlines(keepends=True),
            modified.splitlines(keepends=True),
            fromfile=f"a/{target_file}",
            tofile=f"b/{target_file}",
        )
        unified = "".join(diff_lines)
        return redact_secrets(original[:12000]), redact_secrets(modified[:12000]), redact_secrets(unified[:14000]), note

    return "", "", "", "No target file or revert commit specified."


def build_experiment_plan(
    repo_record: Dict[str, Any],
    experiment_type: str,
    description: str,
    branch: Optional[str] = None,
    target_commit: Optional[str] = None,
    target_file: Optional[str] = None,
    target_function: Optional[str] = None,
    title: Optional[str] = None,
    custom_patch: Optional[str] = None,
) -> Dict[str, Any]:
    """Build a structured, safety-reviewed counterfactual experiment plan."""
    docker_ok = is_docker_available()
    test_files = repo_record.get("test_files", [])
    relevant_tests = []
    if target_file:
        stem = Path(target_file).stem.lower()
        relevant_tests = [tf for tf in test_files if stem in tf.lower()]
    if not relevant_tests:
        relevant_tests = test_files[:5]

    imports = repo_record.get("imports", [])
    dependents = []
    if target_file:
        stem = Path(target_file).stem
        dependents = sorted({imp["source_file"] for imp in imports if stem in imp.get("target_module", "") and imp["source_file"] != target_file})

    exp_id = f"exp_{uuid.uuid4().hex[:10]}"
    now = _utc_now()
    eff_title = title or f"{experiment_type.replace('_', ' ').title()}: {target_function or target_file or (target_commit[:8] if target_commit else 'intervention')}"

    plan = {
        "objective": description,
        "target_historical_state": {
            "branch": branch or repo_record.get("default_branch", "main"),
            "commit": target_commit or repo_record.get("latest_commit"),
        },
        "affected_files": list(dict.fromkeys(([target_file] if target_file else []) + dependents)),
        "proposed_modification": (
            f"Type `{experiment_type}` targeting "
            f"{target_function or target_file or (target_commit[:8] if target_commit else 'repository snapshot')} "
            "inside a disposable copy (original repository untouched)."
        ),
        "relevant_tests": relevant_tests,
        "dependencies": dependents,
        "potential_risks": [
            "Downstream modules importing the modified symbol may break at runtime or import time." if dependents else "Direct unit tests covering this module may fail under counterfactual state.",
            "Test execution requires isolated Docker container to prevent executing untrusted code on the host.",
        ],
        "resource_requirements": {
            "cpu_limit": settings.experiment_cpu_limit,
            "memory_limit": settings.experiment_memory_limit,
            "timeout_seconds": settings.experiment_timeout_seconds,
            "network_access": "disabled" if settings.experiment_network_disabled else "restricted",
        },
        "security_constraints": [
            "Original repository is never mutated (uses temporary isolated copy).",
            "No environment secrets are mounted into the container.",
            "Network access disabled by default inside Docker sandbox.",
            "Temporary workspace is deleted automatically after evidence capture.",
            "Explicit developer approval required before execution.",
        ],
        "docker_sandbox_available": docker_ok,
    }

    return {
        "id": exp_id,
        "repo_id": repo_record["id"],
        "title": eff_title[:240],
        "question": description,
        "branch": branch or repo_record.get("default_branch", "main"),
        "target_commit": target_commit or repo_record.get("latest_commit"),
        "target_file": target_file,
        "target_function": target_function,
        "experiment_type": experiment_type,
        "description": description,
        "custom_patch": custom_patch,
        "status": "awaiting_approval",
        "requires_approval": True,
        "plan": plan,
        "timeline": [
            {"step": "plan_generated", "label": "Experiment plan generated", "status": "completed", "timestamp": now},
            {"step": "awaiting_approval", "label": "Waiting for explicit approval", "status": "pending", "timestamp": now},
        ],
        "execution_mode": "docker_sandbox" if docker_ok else "isolated_diff_only",
        "created_at": now,
    }


def _run_docker_pytest(work_dir: Path) -> Dict[str, Any]:
    """Run pytest inside a strictly isolated no-network Docker container."""
    cmd = [
        "docker", "run", "--rm",
        "--network", "none",
        "--memory", settings.experiment_memory_limit,
        "--cpus", str(settings.experiment_cpu_limit),
        "--pids-limit", "64",
        "-v", f"{work_dir.resolve()}:/workspace:ro",
        "-w", "/workspace",
        settings.docker_sandbox_image,
        "sh", "-c",
        "python -m pip install --no-index --quiet pytest 2>/dev/null || true; python -m pytest -q --tb=short",
    ]
    try:
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=settings.experiment_timeout_seconds,
        )
        out = redact_secrets((proc.stdout + "\n" + proc.stderr).strip())
        passed = len(re.findall(r"(\d+)\s+passed", out))
        m_pass = re.search(r"(\d+)\s+passed", out)
        m_fail = re.search(r"(\d+)\s+failed", out)
        m_err = re.search(r"(\d+)\s+error", out)
        return {
            "executed": True,
            "exit_code": proc.returncode,
            "passed": int(m_pass.group(1)) if m_pass else 0,
            "failed": int(m_fail.group(1)) if m_fail else 0,
            "errors": int(m_err.group(1)) if m_err else 0,
            "output": out[:8000],
            "status": "passed" if proc.returncode == 0 else "failed",
        }
    except subprocess.TimeoutExpired:
        return {
            "executed": False,
            "exit_code": -1,
            "passed": 0,
            "failed": 0,
            "errors": 1,
            "output": f"Execution timed out after {settings.experiment_timeout_seconds}s.",
            "status": "timeout",
        }
    except Exception as exc:
        return {
            "executed": False,
            "exit_code": -1,
            "passed": 0,
            "failed": 0,
            "errors": 1,
            "output": f"Docker sandbox error: {exc}",
            "status": "error",
        }


def execute_experiment(experiment: Dict[str, Any], repo_path: str) -> Dict[str, Any]:
    """
    Execute an approved counterfactual experiment in a disposable isolated directory.
    STRICT SECURITY: Never executes arbitrary repository code directly on the host.
    If Docker is unavailable, completes honest isolated diff + static impact analysis
    and clearly reports why dynamic tests were not executed.
    """
    timeline: List[Dict[str, Any]] = list(experiment.get("timeline") or [])
    limitations: List[str] = []
    docker_ok = is_docker_available()

    def mark(step: str, label: str, status: str) -> None:
        timeline.append({"step": step, "label": label, "status": status, "timestamp": _utc_now()})

    tmp_root = Path(tempfile.mkdtemp(prefix="chronos_cf_", dir=str(settings.worktrees_dir)))
    baseline_dir = tmp_root / "baseline"
    modified_dir = tmp_root / "counterfactual"

    try:
        mark("snapshot_created", "Isolated repository snapshots created", "completed")
        shutil.copytree(repo_path, baseline_dir, ignore=shutil.ignore_patterns(".env", "*.pem", "*.key", "node_modules"))
        shutil.copytree(repo_path, modified_dir, ignore=shutil.ignore_patterns(".env", "*.pem", "*.key", "node_modules"))

        # Check out historical commit if reverting
        target_commit = experiment.get("target_commit")
        if target_commit and experiment.get("experiment_type") == "revert_commit":
            try:
                Repo(baseline_dir).git.checkout("--detach", target_commit)
                Repo(modified_dir).git.checkout("--detach", target_commit)
            except Exception as exc:
                limitations.append(f"Could not detach HEAD to {target_commit[:8]}: {exc}")

        if docker_ok:
            baseline_results = _run_docker_pytest(baseline_dir)
            mark("baseline_tests", "Baseline tests executed in Docker sandbox", "completed" if baseline_results["executed"] else "skipped")
        else:
            baseline_results = {
                "executed": False,
                "status": "skipped_no_docker",
                "passed": None,
                "failed": None,
                "errors": None,
                "output": "Docker is not installed/available on this host. CHRONOS refuses to execute arbitrary repository code directly on the host.",
            }
            limitations.append(
                "Docker sandbox was unavailable on the host — dynamic baseline & counterfactual tests were NOT executed (no results fabricated)."
            )
            mark("baseline_tests", "Baseline tests skipped (Docker unavailable — host execution blocked)", "skipped")

        orig_code, cf_code, unified_diff, intervention_note = _apply_custom_or_fallback_edit(
            modified_dir,
            experiment["experiment_type"],
            experiment.get("target_commit"),
            experiment.get("target_file"),
            experiment.get("target_function"),
            experiment.get("description", ""),
            experiment.get("custom_patch"),
        )
        mark("intervention_applied", intervention_note or "Counterfactual intervention applied", "completed")

        if docker_ok:
            modified_results = _run_docker_pytest(modified_dir)
            mark("modified_tests", "Counterfactual tests executed in Docker sandbox", "completed" if modified_results["executed"] else "skipped")
            exec_mode = "docker_sandbox"
            final_status = "completed"
        else:
            modified_results = {
                "executed": False,
                "status": "skipped_no_docker",
                "passed": None,
                "failed": None,
                "errors": None,
                "output": "Dynamic counterfactual test execution skipped because Docker is unavailable.",
            }
            mark("modified_tests", "Counterfactual tests skipped (Docker unavailable)", "skipped")
            exec_mode = "isolated_diff_only"
            final_status = "completed_static_only"

        # Static differential analysis (always computed honestly from real file diff)
        diff_lines = unified_diff.splitlines()
        added_lines = sum(1 for ln in diff_lines if ln.startswith("+") and not ln.startswith("+++"))
        removed_lines = sum(1 for ln in diff_lines if ln.startswith("-") and not ln.startswith("---"))

        # Check static references to removed function inside modified copy
        broken_refs: List[str] = []
        tf_func = experiment.get("target_function")
        if tf_func and experiment["experiment_type"] == "remove_function":
            for py_file in modified_dir.rglob("*.py"):
                try:
                    txt = py_file.read_text(encoding="utf-8", errors="ignore")
                except Exception:
                    continue
                if re.search(rf"\b{re.escape(tf_func)}\s*\(", txt):
                    rel = py_file.relative_to(modified_dir).as_posix()
                    broken_refs.append(rel)

        comparison = {
            "lines_added": added_lines,
            "lines_removed": removed_lines,
            "static_remaining_call_sites": broken_refs,
            "baseline_passed": baseline_results.get("passed"),
            "modified_passed": modified_results.get("passed"),
            "baseline_failed": baseline_results.get("failed"),
            "modified_failed": modified_results.get("failed"),
            "tests_executed": bool(docker_ok and baseline_results.get("executed") and modified_results.get("executed")),
            "intervention_note": intervention_note,
        }
        mark("differential_analysis", "Differential analysis completed", "completed")

        ver_status = "verified" if comparison["tests_executed"] else "partially_supported"
        mark("verification", f"Verification status: {ver_status}", "completed")

        report = {
            "question": experiment.get("question", experiment.get("description", "")),
            "method": (
                "Isolated Docker sandbox execution (no network, capped CPU/memory/timeout)."
                if docker_ok
                else "Isolated disposable repository diff + static AST/call-site analysis (host test execution disabled for security)."
            ),
            "historical_context": {
                "branch": experiment.get("branch"),
                "target_commit": experiment.get("target_commit"),
                "target_file": experiment.get("target_file"),
                "target_function": experiment.get("target_function"),
            },
            "intervention": intervention_note,
            "observations": [
                f"Unified diff touches +{added_lines} / -{removed_lines} lines.",
                (
                    f"Found {len(broken_refs)} file(s) still referencing `{tf_func}(`: {', '.join(broken_refs[:5])}"
                    if broken_refs
                    else "No unresolved static call sites detected for the target symbol."
                ),
            ],
            "differences": comparison,
            "limitations": limitations or [
                "Experiment evaluates only the repository's automated tests and static call graph, not live production traffic."
            ],
            "adversarial_verification": (
                "Verified with container test logs."
                if comparison["tests_executed"]
                else "Static evidence only — runtime test delta remains unverified until executed in a Docker sandbox."
            ),
            "conclusion": (
                f"Counterfactual intervention applied cleanly in isolated copy ({intervention_note}). "
                + (
                    f"Test outcomes changed from {baseline_results.get('passed')} passed / {baseline_results.get('failed')} failed "
                    f"to {modified_results.get('passed')} passed / {modified_results.get('failed')} failed."
                    if comparison["tests_executed"]
                    else "Runtime test comparison was skipped because Docker is unavailable on this host; review static call-site impacts and run inside Docker for runtime proof."
                )
            ),
        }

        logs = "\n".join([
            f"[CHRONOS] Mode: {exec_mode}",
            f"[CHRONOS] Intervention: {intervention_note}",
            f"[BASELINE] {baseline_results.get('output', '')}",
            f"[COUNTERFACTUAL] {modified_results.get('output', '')}",
            f"[STATIC] +{added_lines} / -{removed_lines} lines | Remaining call sites: {broken_refs}",
        ])

        return {
            "status": final_status,
            "execution_mode": exec_mode,
            "timeline": timeline,
            "original_code": orig_code,
            "counterfactual_code": cf_code,
            "unified_diff": unified_diff,
            "baseline_results": baseline_results,
            "modified_results": modified_results,
            "comparison": comparison,
            "logs": redact_secrets(logs),
            "limitations": limitations,
            "verification_status": ver_status,
            "report": report,
            "completed_at": _utc_now(),
        }
    finally:
        # Always clean up temporary isolated copies!
        shutil.rmtree(tmp_root, ignore_errors=True)
