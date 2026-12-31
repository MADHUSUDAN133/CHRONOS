from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.engines.archaeology import analyze_repository
from app.engines.decisions import extract_decisions_and_bugs
from app.engines.health import evaluate_decision_health
from app.engines.invariants import discover_invariants
from app.engines.verification import verify_findings
from app.services.sample_repo import ensure_sample_repository
from app.services.vector_store import EvidenceVectorStore


def run_evaluation() -> dict:
    repo_path = ensure_sample_repository()
    repo_id = "eval_sample_payments"
    arch = analyze_repository(repo_path, max_commits=100, owner="chronos-demo", repo_name="chronos-payments-demo", source_type="sample")
    decisions, bugs = extract_decisions_and_bugs(repo_id, arch)
    invariants = discover_invariants(repo_id, arch, bugs)
    health = evaluate_decision_health(repo_id, decisions, arch, bugs)
    verifications = verify_findings(repo_id, arch, decisions, bugs, invariants)

    # 1. Build clean temporary retrieval index for IR evaluation
    tmp_index = Path(__file__).resolve().parent / ".tmp_eval_index.json"
    if tmp_index.exists():
        tmp_index.unlink()
    vs = EvidenceVectorStore(fallback_path=tmp_index)
    for d in decisions:
        vs.upsert(f"dec:{d['id']}", repo_id, "decision", d["decision"], f"{d['reason']} {' '.join(d.get('related_files', []))} {' '.join(d.get('related_functions', []))}", {"files": d.get("related_files", [])})
    for b in bugs:
        vs.upsert(f"bug:{b['id']}", repo_id, "bug", b["title"], f"{b['summary']} {' '.join(b.get('affected_files', []))}", {"files": b.get("affected_files", [])})
    for c in arch["commits"]:
        vs.upsert(f"commit:{c['short_sha']}", repo_id, "commit", c["summary"], c["message"], {"files": c.get("changed_file_paths", [])})
    for inv in invariants:
        vs.upsert(f"inv:{inv['id']}", repo_id, "invariant", inv["proposed_rule"], inv["rationale"], {"files": inv.get("supporting_files", [])})

    # Ground-truth IR queries -> expected keywords/file stems in retrieved hit
    ir_benchmark = [
        {"q": "Why was payment retry mechanism introduced?", "expected": "retry"},
        {"q": "transient gateway timeout INC-104", "expected": "retry"},
        {"q": "merchant configuration TTL cache", "expected": "cache"},
        {"q": "duplicate mixed-case currency ledger bug", "expected": "ledger"},
        {"q": "idempotency key duplicate charge entries", "expected": "idempotency"},
        {"q": "requests 2.25 outdated security review", "expected": "requests"},
        {"q": "multi-worker deployment cache warning", "expected": "multi-worker"},
        {"q": "ADR-001 payment retry policy", "expected": "adr-001"},
        {"q": "normalize lowercase currency codes", "expected": "currency"},
        {"q": "tighten retry timeout backoff concurrency", "expected": "backoff"},
    ]

    hit_at_1 = 0
    hit_at_3 = 0
    rr_sum = 0.0
    for item in ir_benchmark:
        hits = vs.search(item["q"], repo_id=repo_id, limit=5)
        exp = item["expected"].lower()
        found_rank = None
        for idx, h in enumerate(hits, start=1):
            blob = f"{h.get('title', '')} {h.get('text', '')}".lower()
            if exp in blob:
                found_rank = idx
                break
        if found_rank == 1:
            hit_at_1 += 1
        if found_rank is not None and found_rank <= 3:
            hit_at_3 += 1
        if found_rank is not None:
            rr_sum += 1.0 / found_rank

    n_q = len(ir_benchmark)
    ir_metrics = {
        "queries": n_q,
        "hit_at_1": round(hit_at_1 / n_q, 4),
        "recall_at_3": round(hit_at_3 / n_q, 4),
        "mrr": round(rr_sum / n_q, 4),
    }

    # 2. Evidence Reference Validity Rate (SHA & file grounding check)
    total_checks = 0
    passed_checks = 0
    commit_checks_total = 0
    commit_checks_passed = 0
    file_checks_total = 0
    file_checks_passed = 0
    for v in verifications:
        for ck in v.get("checks", []):
            total_checks += 1
            if ck.get("passed"):
                passed_checks += 1
            if ck["check"] == "commit_reference_exists":
                commit_checks_total += 1
                if ck.get("passed"):
                    commit_checks_passed += 1
            if ck["check"] == "files_exist_in_head":
                file_checks_total += 1
                if ck.get("passed"):
                    file_checks_passed += 1

    # 3. Co-change Invariant Discovery check (expected pair: payment_service.py & ledger_service.py)
    found_payment_ledger = any(
        {"payment_service.py", "ledger_service.py"}.issubset(set(inv.get("supporting_files", [])))
        for inv in invariants
    )

    # 4. Bug-fix classification Precision/Recall against known commits
    gt_bug_commits = {c["short_sha"] for c in arch["commits"] if c["summary"].lower().startswith("fix(")}
    pred_bug_commits = {(b.get("fix_commit") or "")[:8] for b in bugs if b.get("fix_commit")}
    tp = len(gt_bug_commits & pred_bug_commits)
    fp = len(pred_bug_commits - gt_bug_commits)
    fn = len(gt_bug_commits - pred_bug_commits)
    bug_prec = tp / (tp + fp) if (tp + fp) else 0.0
    bug_rec = tp / (tp + fn) if (tp + fn) else 0.0
    bug_f1 = (2 * bug_prec * bug_rec / (bug_prec + bug_rec)) if (bug_prec + bug_rec) else 0.0

    # 5. Contradicted / unsupported claim audit
    contradicted = sum(1 for v in verifications if v["status"] == "contradicted")
    unverified = sum(1 for v in verifications if v["status"] == "unverified")
    downgraded = sum(1 for v in verifications if v["adjusted_confidence"] < v["initial_confidence"])

    if tmp_index.exists():
        tmp_index.unlink()

    report = {
        "repository": "chronos-payments-demo (8 commits, labeled eval set)",
        "ir_retrieval": ir_metrics,
        "evidence_grounding": {
            "commit_sha_validity_rate": round(commit_checks_passed / max(1, commit_checks_total), 4),
            "head_file_validity_rate": round(file_checks_passed / max(1, file_checks_total), 4),
            "overall_audit_pass_rate": round(passed_checks / max(1, total_checks), 4),
            "checks_passed": passed_checks,
            "checks_total": total_checks,
        },
        "bug_detection": {
            "tp": tp,
            "fp": fp,
            "fn": fn,
            "precision": round(bug_prec, 4),
            "recall": round(bug_rec, 4),
            "f1": round(bug_f1, 4),
        },
        "invariant_discovery": {
            "candidates_found": len(invariants),
            "target_payment_ledger_pair_recovered": found_payment_ledger,
        },
        "adversarial_audit": {
            "total_claims_audited": len(verifications),
            "downgraded_claims": downgraded,
            "contradicted": contradicted,
            "unverified": unverified,
            "contradiction_rate": round(contradicted / max(1, len(verifications)), 4),
        },
        "decision_health_evaluated": len(health),
    }
    print(json.dumps(report, indent=2))
    return report


if __name__ == "__main__":
    run_evaluation()
