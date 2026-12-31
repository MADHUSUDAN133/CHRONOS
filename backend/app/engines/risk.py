from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List


def analyze_change_risk(
    repo_id: str,
    description: str,
    target_files: List[str],
    archaeology_summary: Dict[str, Any],
    commits: List[Dict[str, Any]],
    bugs: List[Dict[str, Any]],
    invariants: List[Dict[str, Any]],
    branch: str | None = None,
    target_commit: str | None = None,
    proposed_diff: str | None = None,
) -> Dict[str, Any]:
    """
    Module 7B: Future Software Risk Agent.
    Produces evidence-grounded risk hypotheses (never fabricated failure probabilities).
    Transparently explains the factor-based risk index.
    """
    imports = archaeology_summary.get("imports", [])
    test_files = archaeology_summary.get("test_files", [])
    all_files = {f["path"] for f in archaeology_summary.get("file_tree", [])}

    # Infer target files from description if none supplied explicitly
    inferred_files = list(target_files)
    if not inferred_files:
        desc_l = (description + " " + (proposed_diff or "")).lower()
        for fp in all_files:
            stem = fp.split("/")[-1].lower()
            if stem and (stem in desc_l or stem.replace(".py", "") in desc_l):
                inferred_files.append(fp)
    inferred_files = list(dict.fromkeys(inferred_files))[:10]

    # 1) Historical bug density touching target files
    rel_bugs = [
        b for b in bugs if set(b.get("affected_files", [])) & set(inferred_files)
    ] if inferred_files else bugs[:2]
    bug_score = min(100.0, len(rel_bugs) * 32.0)

    # 2) Co-change invariants impacted
    rel_invs = [
        inv for inv in invariants if set(inv.get("supporting_files", [])) & set(inferred_files)
    ] if inferred_files else []
    inv_score = min(100.0, len(rel_invs) * 30.0)

    # 3) Dependency fan-in (other files importing target module stems)
    stems = {f.split("/")[-1].replace(".py", "").replace(".ts", "").replace(".js", "") for f in inferred_files}
    dependents = sorted({
        imp["source_file"]
        for imp in imports
        if any(st and st in imp.get("target_module", "") for st in stems) and imp["source_file"] not in inferred_files
    })
    fanin_score = min(100.0, len(dependents) * 25.0)

    # 4) Historical churn touching target files
    churn_commits = [
        c for c in commits if set(c.get("changed_file_paths", [])) & set(inferred_files)
    ] if inferred_files else []
    churn_score = min(100.0, (len(churn_commits) / max(1, len(commits))) * 110.0)

    # 5) Test coverage gap indicator
    matched_tests = [
        tf for tf in test_files
        if any(st and st in tf for st in stems)
    ] if stems else test_files[:3]
    test_gap_score = 15.0 if matched_tests else (75.0 if inferred_files else 45.0)

    factors = [
        {
            "factor": "historical_bug_density",
            "label": "Historical Bug Involvement",
            "score": round(bug_score, 1),
            "weight": 0.30,
            "details": f"{len(rel_bugs)} historical bug-fix record(s) touch the targeted component(s).",
        },
        {
            "factor": "invariant_exposure",
            "label": "Co-Change Invariant Exposure",
            "score": round(inv_score, 1),
            "weight": 0.25,
            "details": f"{len(rel_invs)} candidate hidden invariant(s) involve the targeted file(s).",
        },
        {
            "factor": "dependency_fan_in",
            "label": "Downstream Dependent Modules",
            "score": round(fanin_score, 1),
            "weight": 0.20,
            "details": f"{len(dependents)} dependent file(s) import the target module(s).",
        },
        {
            "factor": "change_churn",
            "label": "Historical Change Churn",
            "score": round(churn_score, 1),
            "weight": 0.15,
            "details": f"{len(churn_commits)} of {len(commits)} analyzed commit(s) modified these files.",
        },
        {
            "factor": "test_gap",
            "label": "Regression Test Gap",
            "score": round(test_gap_score, 1),
            "weight": 0.10,
            "details": (
                f"{len(matched_tests)} matched test file(s) found."
                if matched_tests
                else "No matched unit test file automatically detected for target files."
            ),
        },
    ]

    score = round(sum(f["score"] * f["weight"] for f in factors), 1)
    if score >= 65:
        level = "high"
    elif score >= 45:
        level = "elevated"
    elif score >= 25:
        level = "moderate"
    else:
        level = "low"

    affected_components = list(dict.fromkeys(inferred_files + dependents))
    recommended_tests = matched_tests[:6] or ["Add targeted regression tests covering the modified code path before merging."]
    for inv in rel_invs[:2]:
        if inv.get("suggested_test"):
            recommended_tests.append(inv["suggested_test"])

    evidence: List[str] = []
    for b in rel_bugs[:4]:
        evidence.append(f"Bug fix {b.get('fix_commit', '')[:8]}: {b.get('title', '')[:100]}")
    for inv in rel_invs[:3]:
        evidence.append(f"Candidate invariant: {inv.get('proposed_rule', '')[:120]}")
    for dep in dependents[:3]:
        evidence.append(f"Dependent module: {dep}")

    uncertainties = [
        "Risk index reflects historical repository correlations, NOT a calibrated probability of failure.",
        "Dynamic runtime behavior, external traffic patterns, and third-party API changes are not observable from static Git history.",
    ]
    if not inferred_files:
        uncertainties.append("No specific target files were matched; provide explicit files or a unified diff for sharper impact mapping.")

    return {
        "id": f"risk_{uuid.uuid4().hex[:10]}",
        "repo_id": repo_id,
        "description": description,
        "branch": branch,
        "target_commit": target_commit,
        "target_files": inferred_files,
        "overall_level": level,
        "score": score,
        "score_formula": (
            "Weighted index (0–100): 0.30 × Bug History + 0.25 × Invariant Exposure + "
            "0.20 × Dependency Fan-In + 0.15 × Change Churn + 0.10 × Test Gap. "
            "Not a probability of failure."
        ),
        "factors": factors,
        "affected_components": affected_components,
        "historical_bugs": [
            {"id": b["id"], "title": b["title"], "fix_commit": (b.get("fix_commit") or "")[:8], "affected_files": b.get("affected_files", [])}
            for b in rel_bugs[:6]
        ],
        "related_invariants": [
            {"id": i["id"], "proposed_rule": i["proposed_rule"], "confidence": i["confidence"], "supporting_files": i.get("supporting_files", [])}
            for i in rel_invs[:6]
        ],
        "recommended_tests": recommended_tests[:8],
        "evidence": evidence,
        "uncertainties": uncertainties,
        "confidence": round(0.76 if inferred_files and evidence else 0.48, 2),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
