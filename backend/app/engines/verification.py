from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List


def verify_findings(
    repo_id: str,
    archaeology: Dict[str, Any],
    decisions: List[Dict[str, Any]],
    bugs: List[Dict[str, Any]],
    invariants: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """
    Module 7A: Adversarial Memory Verification Agent.
    Challenges conclusions deterministically against real Git SHAs, working-tree file existence,
    symbol existence, provenance class, and counterexamples. Downgrades unsupported claims.
    """
    now = datetime.now(timezone.utc).isoformat()
    valid_shas = {c["sha"] for c in archaeology.get("commits", [])}
    valid_short_shas = {c["short_sha"] for c in archaeology.get("commits", [])}
    files_now = {f["path"] for f in archaeology.get("file_tree", [])}
    funcs_now = {s["name"] for s in archaeology.get("symbols", [])}

    records: List[Dict[str, Any]] = []

    for dec in decisions:
        initial_conf = float(dec.get("confidence", 0.5))
        adj_conf = initial_conf
        checks: List[Dict[str, Any]] = []
        supporting: List[str] = []
        contradictory: List[str] = []
        missing: List[str] = []

        # Check 1: Referenced commit exists in repository history
        commit_sha = dec.get("related_commit") or ""
        if commit_sha and (commit_sha in valid_shas or commit_sha[:8] in valid_short_shas):
            checks.append({"check": "commit_reference_exists", "passed": True, "detail": f"Commit {commit_sha[:8]} verified in Git history."})
            supporting.append(f"Commit {commit_sha[:8]} exists in history.")
        else:
            checks.append({"check": "commit_reference_exists", "passed": False, "detail": "No valid commit SHA matched current analyzed history."})
            missing.append("Missing verified commit reference.")
            adj_conf -= 0.15

        # Check 2: Referenced files still exist in HEAD
        rel_files = dec.get("related_files", [])
        present_files = [f for f in rel_files if f in files_now]
        if rel_files and len(present_files) == len(rel_files):
            checks.append({"check": "files_exist_in_head", "passed": True, "detail": f"All {len(rel_files)} file(s) exist in HEAD."})
            supporting.extend(present_files[:3])
        elif present_files:
            checks.append({"check": "files_exist_in_head", "passed": False, "detail": f"{len(present_files)}/{len(rel_files)} referenced files still exist."})
            contradictory.append(f"Missing files in HEAD: {', '.join(set(rel_files) - set(present_files))}")
            adj_conf -= 0.10
        elif rel_files:
            checks.append({"check": "files_exist_in_head", "passed": False, "detail": "None of the referenced files exist in HEAD."})
            contradictory.append("All referenced files appear deleted or renamed.")
            adj_conf -= 0.25
        else:
            checks.append({"check": "files_exist_in_head", "passed": False, "detail": "No source files attached to claim."})
            missing.append("No linked source file evidence.")
            adj_conf -= 0.10

        # Check 3: Explicit documentation vs inference
        prov = dec.get("provenance", "unknown")
        if prov == "explicitly_documented":
            checks.append({"check": "explicit_source_rationale", "passed": True, "detail": "Rationale explicitly documented in commit or ADR."})
            supporting.append("Explicitly documented source rationale.")
        elif prov == "strongly_inferred":
            checks.append({"check": "explicit_source_rationale", "passed": False, "detail": "Inferred from commit body/diff; no explicit DECISION tag."})
            missing.append("No explicit DECISION rationale marker — treated as strong inference.")
            adj_conf -= 0.08
        else:
            checks.append({"check": "explicit_source_rationale", "passed": False, "detail": "Weakly inferred or unknown rationale."})
            missing.append("Original reasoning not explicitly documented; downgraded confidence.")
            adj_conf -= 0.14

        # Check 4: Function references still exist
        rel_funcs = dec.get("related_functions", [])
        if rel_funcs:
            matched_funcs = [fn for fn in rel_funcs if fn in funcs_now]
            if len(matched_funcs) == len(rel_funcs):
                checks.append({"check": "symbols_exist", "passed": True, "detail": f"Symbols verified: {', '.join(matched_funcs[:4])}"})
            else:
                checks.append({"check": "symbols_exist", "passed": False, "detail": f"Only {len(matched_funcs)}/{len(rel_funcs)} symbols found in HEAD AST."})
                contradictory.append(f"Symbols not found in HEAD: {', '.join(set(rel_funcs) - set(matched_funcs))}")
                adj_conf -= 0.08

        adj_conf = round(max(0.1, min(0.95, adj_conf)), 2)
        if contradictory and adj_conf < 0.45:
            status = "contradicted"
        elif prov == "explicitly_documented" and not contradictory and len(supporting) >= 2:
            status = "historically_supported"
        elif missing and adj_conf >= 0.45:
            status = "partially_supported"
        elif adj_conf < 0.45:
            status = "unverified"
        else:
            status = "historically_supported"

        dec["verification_status"] = status
        dec["confidence"] = adj_conf

        records.append({
            "id": f"ver_{dec['id']}",
            "repo_id": repo_id,
            "target_type": "decision",
            "target_id": dec["id"],
            "original_claim": f"{dec['decision']} — {dec['reason'][:180]}",
            "claim_type": prov,
            "initial_confidence": round(initial_conf, 2),
            "adjusted_confidence": adj_conf,
            "status": status,
            "checks": checks,
            "supporting_evidence": supporting,
            "contradictory_evidence": contradictory,
            "missing_evidence": missing,
            "verifier_notes": (
                "Claim retained as historically supported based on commit and file evidence."
                if status == "historically_supported"
                else "Confidence adjusted after adversarial provenance and evidence checks."
            ),
            "verified_at": now,
        })

    # Verify candidate invariants
    for inv in invariants[:12]:
        initial_conf = float(inv.get("confidence", 0.5))
        ce_count = len(inv.get("counterexamples", []))
        adj_conf = round(max(0.2, initial_conf - min(0.2, ce_count * 0.04)), 2)
        checks = [
            {
                "check": "statistical_support",
                "passed": inv.get("support_count", 0) >= 2,
                "detail": f"Co-changed in {inv.get('support_count', 0)} commit(s).",
            },
            {
                "check": "counterexample_audit",
                "passed": ce_count == 0,
                "detail": f"{ce_count} solo-change counterexample(s) observed in history.",
            },
            {
                "check": "causal_claim_guard",
                "passed": True,
                "detail": "Labeled as candidate statistical correlation, not an enforced rule.",
            },
        ]
        status = "partially_supported" if ce_count > 0 or adj_conf < 0.72 else "historically_supported"
        inv["verification_status"] = status
        inv["confidence"] = adj_conf

        records.append({
            "id": f"ver_{inv['id']}",
            "repo_id": repo_id,
            "target_type": "invariant",
            "target_id": inv["id"],
            "original_claim": inv["proposed_rule"],
            "claim_type": "statistical_correlation",
            "initial_confidence": round(initial_conf, 2),
            "adjusted_confidence": adj_conf,
            "status": status,
            "checks": checks,
            "supporting_evidence": [f"Commits: {', '.join(inv.get('supporting_commits', [])[:4])}"],
            "contradictory_evidence": [f"{ce_count} counterexample commit(s) modified only one file."] if ce_count else [],
            "missing_evidence": ["Experimental counterfactual validation not yet executed."],
            "verifier_notes": (
                "Counterexamples present — downgraded to partially supported hypothesis."
                if ce_count > 0
                else "No solo-change counterexamples observed in analyzed commit window."
            ),
            "verified_at": now,
        })

    return records
