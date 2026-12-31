from __future__ import annotations

import re
from typing import Any, Dict, List


# Known older major/minor floors for honest, local advisory hints without pretending to run a live CVE feed
KNOWN_LEGACY_PINS = {
    "requests": ((2, 27), "requests versions prior to 2.27 lack later security and TLS fixes (review advisory status offline/online)."),
    "urllib3": ((1, 26), "urllib3 <1.26 has documented deprecation and security advisories."),
    "pyyaml": ((5, 4), "PyYAML <5.4 had unsafe loader defaults."),
    "django": ((4, 0), "Django <4.0 is past end-of-life."),
    "flask": ((2, 2), "Flask <2.2 is outdated relative to current security releases."),
    "lodash": ((4, 17), "lodash <4.17 has documented prototype pollution advisories."),
}


def _parse_version_tuple(version_str: str) -> tuple[int, int] | None:
    m = re.search(r"(\d+)\.(\d+)", version_str or "")
    if not m:
        return None
    return int(m.group(1)), int(m.group(2))


def evaluate_decision_health(
    repo_id: str,
    decisions: List[Dict[str, Any]],
    archaeology: Dict[str, Any],
    bugs: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """
    Module 5: Engineering Decision Expiration Detector.
    NEVER marks a decision outdated solely because of age.
    Uses transparent weighted factors with an explicit formula explanation.
    """
    deps = archaeology.get("dependencies", [])
    commits = archaeology.get("commits", [])
    files_in_repo = {f["path"] for f in archaeology.get("file_tree", [])}
    test_files = archaeology.get("test_files", [])
    docs_text = "\n".join(archaeology.get("docs_contents", {}).values()).lower()

    # Check if multi-worker / deprecated / outdated signals exist in repo files/messages
    commit_text_all = "\n".join(c.get("message", "") for c in commits).lower()

    legacy_dep_findings: List[str] = []
    for d in deps:
        name = d.get("name", "").lower()
        ver = d.get("version", "")
        if name in KNOWN_LEGACY_PINS:
            floor, note = KNOWN_LEGACY_PINS[name]
            vt = _parse_version_tuple(ver)
            if vt and vt < floor:
                legacy_dep_findings.append(f"{name}{ver}: {note}")

    results: List[Dict[str, Any]] = []
    for dec in decisions:
        dec_text = f"{dec.get('decision', '')} {dec.get('reason', '')} {' '.join(dec.get('validity_conditions', []))}".lower()
        rel_files = dec.get("related_files", [])
        detected_changes: List[str] = []

        # Factor 1: Evidence & File Existence (weight 0.25)
        existing_files = [f for f in rel_files if f in files_in_repo]
        if not rel_files:
            f1_score, f1_status, f1_detail = 65.0, "unknown", "No specific source files linked to this decision."
        elif len(existing_files) == len(rel_files):
            f1_score, f1_status, f1_detail = 95.0, "ok", f"All {len(rel_files)} referenced file(s) still exist in HEAD."
        else:
            missing = [f for f in rel_files if f not in files_in_repo]
            f1_score = max(25.0, 95.0 * (len(existing_files) / max(1, len(rel_files))))
            f1_status = "warning" if existing_files else "critical"
            f1_detail = f"Missing referenced file(s): {', '.join(missing[:3])}"
            detected_changes.append(f"Referenced files removed/moved: {', '.join(missing[:3])}")

        # Factor 2: Dependency Maintenance & Advisories (weight 0.25)
        related_legacy = [
            msg for msg in legacy_dep_findings
            if msg.split(":")[0].split("=")[0].strip() in dec_text or any(f.endswith("requirements.txt") or f.endswith("package.json") for f in rel_files)
        ]
        if related_legacy:
            f2_score, f2_status = 42.0, "critical"
            f2_detail = f"Flagged legacy dependency pin(s): {related_legacy[0]}"
            detected_changes.extend(related_legacy[:2])
        elif legacy_dep_findings and ("dependency" in dec_text or "requests" in dec_text or "review" in dec_text):
            f2_score, f2_status = 50.0, "warning"
            f2_detail = f"Repository contains outdated dependency pin(s) noted in docs: {legacy_dep_findings[0]}"
            detected_changes.append(legacy_dep_findings[0])
        else:
            f2_score, f2_status = 88.0, "ok"
            f2_detail = "No local legacy dependency pin conflicts detected (live CVE feed not connected offline)."

        # Factor 3: Runtime Assumption Drift / Config Changes (weight 0.25)
        drift_hits = []
        if ("single-instance" in dec_text or "cache" in dec_text) and ("multi_worker_mode" in commit_text_all or "multi-worker" in commit_text_all or "multi-worker" in docs_text):
            drift_hits.append("Multi-worker deployment mode detected after single-instance cache decision.")
        if "timeout" in dec_text and any(c.get("classification") == "config" or "tighten retry timeout" in c.get("summary", "").lower() for c in commits):
            drift_hits.append("Retry/timeout configuration changed after the original decision commit.")
        if "outdated" in dec_text or "revisit" in dec_text or "review recommended" in dec_text:
            drift_hits.append("Explicit review note found in decision text or ADR documentation.")

        if drift_hits:
            f3_score = max(35.0, 82.0 - len(drift_hits) * 24.0)
            f3_status = "critical" if f3_score < 50 else "warning"
            f3_detail = " | ".join(drift_hits)
            detected_changes.extend(drift_hits)
        else:
            f3_score, f3_status, f3_detail = 90.0, "ok", "No explicit validity-condition violations found in commits or docs."

        # Factor 4: Subsequent Bug Activity & Test Coverage (weight 0.25)
        rel_bugs = [b for b in bugs if set(b.get("affected_files", [])) & set(rel_files)]
        covered_tests = [
            tf for tf in test_files
            if any(f.split("/")[-1].replace(".py", "").replace(".ts", "") in tf for f in rel_files)
        ]
        if rel_bugs and not covered_tests:
            f4_score, f4_status = 45.0, "critical"
            f4_detail = f"{len(rel_bugs)} subsequent bug-fix commit(s) touched related files without matched test file."
            detected_changes.append(f"{len(rel_bugs)} related bugfix commit(s) with no matched unit test.")
        elif rel_bugs:
            f4_score, f4_status = 68.0, "warning"
            f4_detail = f"{len(rel_bugs)} bug-fix commit(s) touched related files; {len(covered_tests)} matched test file(s) exist."
        elif covered_tests:
            f4_score, f4_status = 92.0, "ok"
            f4_detail = f"Matched test file(s) found ({', '.join(covered_tests[:2])}) with no linked post-decision bugs."
        else:
            f4_score, f4_status = 74.0, "unknown"
            f4_detail = "No matched test file automatically identified; manual test verification advised."

        factors = [
            {
                "factor": "file_and_evidence_integrity",
                "label": "Code & Evidence Integrity",
                "score": round(f1_score, 1),
                "weight": 0.25,
                "status": f1_status,
                "details": f1_detail,
                "evidence_refs": existing_files[:3],
            },
            {
                "factor": "dependency_maintenance",
                "label": "Dependency & Advisory Hygiene",
                "score": round(f2_score, 1),
                "weight": 0.25,
                "status": f2_status,
                "details": f2_detail,
                "evidence_refs": [d["source_file"] for d in deps[:2]] if deps else [],
            },
            {
                "factor": "assumption_drift",
                "label": "Validity Condition & Config Drift",
                "score": round(f3_score, 1),
                "weight": 0.25,
                "status": f3_status,
                "details": f3_detail,
                "evidence_refs": [dec.get("related_commit", "")[:8]] if dec.get("related_commit") else [],
            },
            {
                "factor": "test_and_bug_signal",
                "label": "Bug Activity & Test Coverage",
                "score": round(f4_score, 1),
                "weight": 0.25,
                "status": f4_status,
                "details": f4_detail,
                "evidence_refs": covered_tests[:2],
            },
        ]

        health_score = round(sum(f["score"] * f["weight"] for f in factors), 1)
        if dec.get("provenance") == "unknown" and not rel_files:
            status = "insufficient_evidence"
            action = "Gather additional documentation or commit context before assessing validity."
        elif health_score < 60:
            status = "potentially_outdated"
            action = "Schedule architectural review and run a counterfactual experiment or dependency upgrade plan."
        elif health_score < 80:
            status = "review_recommended"
            action = "Verify validity conditions against current deployment config and flagged changes."
        else:
            status = "healthy"
            action = "No invalidating signals observed; continue routine monitoring."

        results.append({
            "id": f"hlth_{dec['id']}",
            "repo_id": repo_id,
            "decision_id": dec["id"],
            "decision_title": dec["decision"],
            "original_date": dec.get("created_at"),
            "health_score": health_score,
            "status": status,
            "factors": factors,
            "detected_changes": detected_changes,
            "validity_conditions": dec.get("validity_conditions", []),
            "formula_explanation": (
                "Weighted mean: 0.25 × Code Integrity + 0.25 × Dependency Hygiene + "
                "0.25 × Validity Condition Drift + 0.25 × Bug/Test Signal. Age is intentionally NOT a penalty."
            ),
            "recommended_action": action,
            "evaluated_at": archaeology.get("commits", [{}])[0].get("committed_at") if archaeology.get("commits") else "",
        })

    return results
