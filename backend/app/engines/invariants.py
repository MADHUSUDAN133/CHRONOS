from __future__ import annotations

from collections import Counter, defaultdict
from itertools import combinations
from typing import Any, Dict, List

from app.utils.security import is_config_file, is_test_file


def discover_invariants(
    repo_id: str,
    archaeology: Dict[str, Any],
    bugs: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """
    Module 6: Hidden Engineering Knowledge Discovery.
    Uses real Git commit co-change analysis + bug regression evidence.
    Always presents findings as statistical candidate invariants, never proven rules.
    """
    commits: List[Dict[str, Any]] = archaeology.get("commits", [])
    if len(commits) < 2:
        return []

    file_counts: Counter[str] = Counter()
    pair_counts: Counter[tuple[str, str]] = Counter()
    pair_commits: Dict[tuple[str, str], List[str]] = defaultdict(list)
    pair_bug_commits: Dict[tuple[str, str], List[str]] = defaultdict(list)
    solo_bug_commits: Dict[str, List[str]] = defaultdict(list)

    for c in commits:
        files = sorted(set(c.get("changed_file_paths", [])))
        if len(files) > 15:
            # Skip massive bulk commits to reduce spurious correlations
            continue
        for f in files:
            file_counts[f] += 1
        for a, b in combinations(files, 2):
            pair_counts[(a, b)] += 1
            pair_commits[(a, b)].append(c["short_sha"])
            if c.get("classification") == "bugfix":
                pair_bug_commits[(a, b)].append(c["short_sha"])

    # Index single-file modifications preceding a bugfix touching the partner
    for b in bugs:
        bfiles = set(b.get("affected_files", []))
        for bf in bfiles:
            solo_bug_commits[bf].append((b.get("fix_commit") or "")[:8])

    invariants: List[Dict[str, Any]] = []
    inv_idx = 1

    # Rank pairs by support count and co-change ratio
    ranked = sorted(pair_counts.items(), key=lambda kv: (kv[1], kv[1] / max(1, min(file_counts[kv[0][0]], file_counts[kv[0][1]]))), reverse=True)

    for (fa, fb), co_cnt in ranked:
        if co_cnt < 2:
            continue
        min_cnt = max(1, min(file_counts[fa], file_counts[fb]))
        max_cnt = max(1, max(file_counts[fa], file_counts[fb]))
        jaccard = co_cnt / max(1, file_counts[fa] + file_counts[fb] - co_cnt)
        ratio = co_cnt / min_cnt
        if ratio < 0.5 and co_cnt < 3:
            continue

        # Detect counterexamples where only one of the pair changed
        examples: List[Dict[str, Any]] = []
        counterexamples: List[Dict[str, Any]] = []
        for c in commits:
            fs = set(c.get("changed_file_paths", []))
            if fa in fs and fb in fs:
                examples.append({
                    "commit": c["short_sha"],
                    "summary": c["summary"][:120],
                    "timestamp": c["committed_at"],
                    "classification": c["classification"],
                })
            elif (fa in fs) ^ (fb in fs):
                solo_file = fa if fa in fs else fb
                counterexamples.append({
                    "commit": c["short_sha"],
                    "only_changed": solo_file,
                    "summary": c["summary"][:120],
                    "timestamp": c["committed_at"],
                    "classification": c["classification"],
                })

        if is_test_file(fa) or is_test_file(fb):
            pattern_type = "test_coupling"
            rule = f"Changes to '{fb if is_test_file(fa) else fa}' frequently require synchronized updates in '{fa if is_test_file(fa) else fb}'."
        elif is_config_file(fa) or is_config_file(fb):
            pattern_type = "config_pair"
            rule = f"Configuration file '{fa if is_config_file(fa) else fb}' and '{fb if is_config_file(fa) else fa}' co-change repeatedly."
        elif pair_bug_commits.get((fa, fb)):
            pattern_type = "regression_pattern"
            rule = f"'{fa}' and '{fb}' frequently co-change, including in bug-fix commits — consider checking both together during edits."
        else:
            pattern_type = "co_modified_files"
            rule = f"'{fa}' and '{fb}' exhibit strong historical co-modification ({co_cnt} shared commits)."

        bug_bonus = 0.1 if pair_bug_commits.get((fa, fb)) else 0.0
        penalty = min(0.25, len(counterexamples) * 0.06)
        confidence = round(max(0.25, min(0.88, 0.35 + jaccard * 0.45 + bug_bonus - penalty)), 2)

        invariants.append({
            "id": f"inv_{repo_id}_{inv_idx:03d}",
            "repo_id": repo_id,
            "proposed_rule": rule,
            "rationale": (
                f"Observed in {co_cnt} co-change commit(s) (Jaccard similarity {jaccard:.2f}, "
                f"conditional co-change ratio {ratio:.2f}). Statistical correlation only — not yet a proven invariant."
            ),
            "pattern_type": pattern_type,
            "supporting_files": [fa, fb],
            "supporting_functions": [],
            "supporting_commits": pair_commits[(fa, fb)][:10],
            "historical_examples": examples[:6],
            "counterexamples": counterexamples[:6],
            "support_count": co_cnt,
            "co_change_ratio": round(ratio, 3),
            "confidence": confidence,
            "verification_status": "partially_supported" if counterexamples else "historically_supported",
            "review_state": "candidate",
            "suggested_test": (
                f"Add an integration test verifying consistency between `{fa}` and `{fb}` whenever either module changes."
            ),
        })
        inv_idx += 1
        if inv_idx > 25:
            break

    return invariants
