from __future__ import annotations

import re
import uuid
from typing import Any, Dict, List

from app.utils.security import is_config_file, is_doc_file


DECISION_PATTERN = re.compile(r"(?:DECISION|Decision)\s*:\s*(.+)", re.IGNORECASE)
REASON_PATTERN = re.compile(r"(?:Reason|Why|Context|Rationale)\s*:\s*(.+)", re.IGNORECASE)
VALIDITY_PATTERN = re.compile(r"(?:Validity condition|Assumption|Valid while)\s*:\s*(.+)", re.IGNORECASE)
ISSUE_REF_PATTERN = re.compile(r"(?:INC-\d+|#\d+|ADR-\d+|RFC-\d+)", re.IGNORECASE)


def extract_decisions_and_bugs(
    repo_id: str,
    archaeology: Dict[str, Any],
) -> tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """
    Module 2: Historical Engineering Decision Intelligence + Bug Historian.
    Never invents reasons. Explicitly distinguishes:
      - explicitly_documented
      - strongly_inferred
      - weakly_inferred
      - unknown
    """
    decisions: List[Dict[str, Any]] = []
    bugs: List[Dict[str, Any]] = []
    commits: List[Dict[str, Any]] = archaeology.get("commits", [])
    symbols: List[Dict[str, Any]] = archaeology.get("symbols", [])
    test_files: List[str] = archaeology.get("test_files", [])
    docs_contents: Dict[str, str] = archaeology.get("docs_contents", {})
    github_issues: List[Dict[str, Any]] = archaeology.get("github_issues", [])

    dec_counter = 1
    bug_counter = 1

    # Helper: map file -> functions
    funcs_by_file: Dict[str, List[str]] = {}
    for s in symbols:
        funcs_by_file.setdefault(s["file_path"], []).append(s["name"])

    def matching_tests(files: List[str]) -> List[str]:
        matched = []
        for f in files:
            stem = f.split("/")[-1].replace(".py", "").replace(".ts", "").replace(".js", "")
            for tf in test_files:
                if stem and stem in tf and tf not in matched:
                    matched.append(tf)
        return matched

    for c in commits:
        msg = c.get("message", "")
        summary = c.get("summary", "")
        files = c.get("changed_file_paths", [])
        sha = c["sha"]
        short_sha = c["short_sha"]
        cls = c.get("classification", "chore")
        ts = c["committed_at"]

        related_funcs: List[str] = []
        for f in files:
            for fn in funcs_by_file.get(f, []):
                if fn.split(".")[-1] in c.get("diff_preview", "") or fn.split(".")[-1] in msg:
                    related_funcs.append(fn)
        related_funcs = list(dict.fromkeys(related_funcs))[:8]
        evidence: List[Dict[str, Any]] = [
            {
                "evidence_id": f"ev_{uuid.uuid4().hex[:8]}",
                "source_type": "commit",
                "source_ref": short_sha,
                "excerpt": summary[:220],
                "timestamp": ts,
            }
        ]
        for f in files[:4]:
            evidence.append({
                "evidence_id": f"ev_{uuid.uuid4().hex[:8]}",
                "source_type": "file",
                "source_ref": f,
                "excerpt": f"Modified in commit {short_sha}",
                "timestamp": ts,
            })

        # 1) Explicit DECISION: tag in commit message
        dec_match = DECISION_PATTERN.search(msg)
        reason_match = REASON_PATTERN.search(msg)
        validity_match = VALIDITY_PATTERN.search(msg)
        issue_refs = ISSUE_REF_PATTERN.findall(msg)

        if dec_match or cls == "decision":
            decision_text = dec_match.group(1).strip() if dec_match else summary
            if reason_match:
                reason_text = reason_match.group(1).strip()
                provenance = "explicitly_documented"
                confidence = 0.90
            else:
                reason_text = (
                    "Explicitly recorded decision in commit message; no separate rationale field was provided."
                )
                provenance = "explicitly_documented" if dec_match else "strongly_inferred"
                confidence = 0.78 if dec_match else 0.66
            validity = [validity_match.group(1).strip()] if validity_match else []
            for ref in issue_refs:
                evidence.append({
                    "evidence_id": f"ev_{uuid.uuid4().hex[:8]}",
                    "source_type": "issue",
                    "source_ref": ref,
                    "excerpt": f"Referenced inside commit {short_sha}",
                    "timestamp": ts,
                })
            for tf in matching_tests(files)[:2]:
                evidence.append({
                    "evidence_id": f"ev_{uuid.uuid4().hex[:8]}",
                    "source_type": "test",
                    "source_ref": tf,
                    "excerpt": "Associated test file covering modified module",
                    "timestamp": ts,
                })
            decisions.append({
                "id": f"dec_{repo_id}_{dec_counter:03d}",
                "decision_code": f"DEC_{dec_counter:03d}",
                "repo_id": repo_id,
                "decision": decision_text[:280],
                "reason": reason_text[:500],
                "provenance": provenance,
                "related_files": files[:8],
                "related_functions": related_funcs,
                "related_commit": sha,
                "source_evidence": evidence,
                "validity_conditions": validity or ["Review if core runtime assumptions or dependencies change."],
                "confidence": confidence,
                "verification_status": "historically_supported" if provenance == "explicitly_documented" else "partially_supported",
                "created_at": ts,
            })
            dec_counter += 1

        # 2) Bugfix commits -> Bug Historian records
        if cls == "bugfix":
            # Try to find likely introducing commit touching the same files earlier
            intro_commit = None
            seen_current = False
            for prev in commits:
                if prev["sha"] == sha:
                    seen_current = True
                    continue
                if seen_current and set(prev.get("changed_file_paths", [])) & set(files):
                    intro_commit = prev["sha"]
                    break
            bugs.append({
                "id": f"bug_{repo_id}_{bug_counter:03d}",
                "repo_id": repo_id,
                "title": summary[:240],
                "summary": msg[:600],
                "fix_commit": sha,
                "introduced_by_commit": intro_commit,
                "affected_files": files[:8],
                "affected_functions": related_funcs,
                "related_tests": matching_tests(files)[:5],
                "evidence": evidence,
                "timestamp": ts,
                "confidence": 0.84 if issue_refs else 0.71,
                "verification_status": "historically_supported",
            })
            bug_counter += 1

        # 3) Significant feature / config commit without explicit DECISION marker -> weakly_inferred or strongly_inferred
        elif not dec_match and cls in ("feature", "config") and (len(files) >= 1 and (c.get("insertions", 0) >= 15 or any(is_config_file(f) for f in files))):
            body_lines = [ln.strip() for ln in msg.splitlines()[1:] if ln.strip()]
            has_body = len(body_lines) > 0
            decisions.append({
                "id": f"dec_{repo_id}_{dec_counter:03d}",
                "decision_code": f"DEC_{dec_counter:03d}",
                "repo_id": repo_id,
                "decision": summary[:280],
                "reason": (
                    body_lines[0][:400]
                    if has_body
                    else "Original reasoning is not explicitly documented in the commit message (inferred from code change only)."
                ),
                "provenance": "strongly_inferred" if has_body else "weakly_inferred",
                "related_files": files[:8],
                "related_functions": related_funcs,
                "related_commit": sha,
                "source_evidence": evidence,
                "validity_conditions": ["Inferred from repository commit history; verify against current requirements."],
                "confidence": 0.68 if has_body else 0.44,
                "verification_status": "partially_supported" if has_body else "unverified",
                "created_at": ts,
            })
            dec_counter += 1

    # 4) ADR / architecture docs extraction
    for doc_path, text in docs_contents.items():
        if not is_doc_file(doc_path):
            continue
        if any(k in doc_path.lower() for k in ("adr", "decision", "rfc", "architecture")):
            title_line = next((ln.lstrip("# ").strip() for ln in text.splitlines() if ln.strip().startswith("#")), doc_path)
            decisions.append({
                "id": f"dec_{repo_id}_{dec_counter:03d}",
                "decision_code": f"DEC_{dec_counter:03d}",
                "repo_id": repo_id,
                "decision": title_line[:260],
                "reason": redact_excerpt(text, 450),
                "provenance": "explicitly_documented",
                "related_files": [doc_path],
                "related_functions": [],
                "related_commit": archaeology.get("latest_commit"),
                "source_evidence": [
                    {
                        "evidence_id": f"ev_{uuid.uuid4().hex[:8]}",
                        "source_type": "doc",
                        "source_ref": doc_path,
                        "excerpt": title_line[:200],
                        "timestamp": None,
                    }
                ],
                "validity_conditions": ["Documented ADR; validate status against latest code and config."],
                "confidence": 0.88,
                "verification_status": "historically_supported",
                "created_at": archaeology.get("commits", [{}])[0].get("committed_at") if archaeology.get("commits") else None,
            })
            dec_counter += 1

    # 5) Include GitHub issues flagged as bugs if fetched
    for iss in github_issues[:10]:
        labels = [l.lower() for l in iss.get("labels", [])]
        if any("bug" in l for l in labels):
            bugs.append({
                "id": f"bug_{repo_id}_{bug_counter:03d}",
                "repo_id": repo_id,
                "title": f"#{iss.get('number')}: {iss.get('title', 'Untitled issue')}"[:240],
                "summary": (iss.get("body") or "")[:500] or "GitHub issue labeled bug.",
                "fix_commit": "",
                "introduced_by_commit": None,
                "affected_files": [],
                "affected_functions": [],
                "related_tests": [],
                "evidence": [
                    {
                        "evidence_id": f"ev_{uuid.uuid4().hex[:8]}",
                        "source_type": "issue",
                        "source_ref": f"#{iss.get('number')}",
                        "excerpt": iss.get("title", "")[:200],
                        "timestamp": iss.get("created_at"),
                        "url": iss.get("url"),
                    }
                ],
                "timestamp": iss.get("created_at") or "",
                "confidence": 0.72,
                "verification_status": "historically_supported",
            })
            bug_counter += 1

    return decisions[:60], bugs[:60]


def redact_excerpt(text: str, limit: int = 450) -> str:
    lines = [ln.strip() for ln in text.splitlines() if ln.strip() and not ln.strip().startswith("#")]
    return " ".join(lines)[:limit]
