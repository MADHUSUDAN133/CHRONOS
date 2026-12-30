from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.config import settings

logger = logging.getLogger("chronos.graph")

NODE_TYPES = [
    "Repository",
    "File",
    "Function",
    "Class",
    "Commit",
    "Issue",
    "PullRequest",
    "Bug",
    "Decision",
    "Test",
    "Dependency",
    "Experiment",
    "Evidence",
    "Invariant",
]

EDGE_TYPES = [
    "INTRODUCED_BY",
    "MODIFIED_BY",
    "FIXES",
    "CAUSED_BY",
    "DEPENDS_ON",
    "TESTED_BY",
    "IMPLEMENTS",
    "REQUIRES",
    "INVALIDATES",
    "RELATED_TO",
    "VERIFIED_BY",
    "OBSERVED_IN",
]

CYPHER_SCHEMA_CONSTRAINTS = [
    "CREATE CONSTRAINT repo_id IF NOT EXISTS FOR (n:Repository) REQUIRE n.id IS UNIQUE",
    "CREATE CONSTRAINT file_id IF NOT EXISTS FOR (n:File) REQUIRE n.id IS UNIQUE",
    "CREATE CONSTRAINT func_id IF NOT EXISTS FOR (n:Function) REQUIRE n.id IS UNIQUE",
    "CREATE CONSTRAINT commit_id IF NOT EXISTS FOR (n:Commit) REQUIRE n.id IS UNIQUE",
    "CREATE CONSTRAINT bug_id IF NOT EXISTS FOR (n:Bug) REQUIRE n.id IS UNIQUE",
    "CREATE CONSTRAINT decision_id IF NOT EXISTS FOR (n:Decision) REQUIRE n.id IS UNIQUE",
    "CREATE CONSTRAINT test_id IF NOT EXISTS FOR (n:Test) REQUIRE n.id IS UNIQUE",
    "CREATE CONSTRAINT experiment_id IF NOT EXISTS FOR (n:Experiment) REQUIRE n.id IS UNIQUE",
    "CREATE CONSTRAINT invariant_id IF NOT EXISTS FOR (n:Invariant) REQUIRE n.id IS UNIQUE",
]


class TemporalGraphService:
    """
    Temporal Engineering Knowledge Graph service.
    Uses Neo4j when configured and reachable; otherwise uses a persistent local JSON graph store
    with the exact same schema, temporal filtering, and epistemic relationship metadata.
    """

    def __init__(self, fallback_path: Optional[Path] = None) -> None:
        self.fallback_path = fallback_path or settings.graph_fallback_path
        self._driver = None
        self.backend_mode = "local_persistent"
        self._nodes: Dict[str, Dict[str, Any]] = {}
        self._edges: Dict[str, Dict[str, Any]] = {}
        self._try_connect_neo4j()
        self._load_local()

    def _try_connect_neo4j(self) -> None:
        if not settings.neo4j_uri or not settings.neo4j_password:
            return
        try:
            from neo4j import GraphDatabase  # type: ignore

            driver = GraphDatabase.driver(
                settings.neo4j_uri,
                auth=(settings.neo4j_user, settings.neo4j_password),
            )
            driver.verify_connectivity()
            self._driver = driver
            self.backend_mode = "neo4j"
            with self._driver.session() as session:
                for stmt in CYPHER_SCHEMA_CONSTRAINTS:
                    try:
                        session.run(stmt)
                    except Exception:
                        pass
            logger.info("Connected to Neo4j at %s", settings.neo4j_uri)
        except Exception as exc:
            logger.warning("Neo4j unavailable (%s). Using local persistent graph store.", exc)
            self._driver = None
            self.backend_mode = "local_persistent"

    def status(self) -> Dict[str, Any]:
        return {
            "backend": self.backend_mode,
            "connected": self.backend_mode == "neo4j",
            "neo4j_configured": bool(settings.neo4j_uri),
            "node_count": len(self._nodes),
            "edge_count": len(self._edges),
            "storage_path": str(self.fallback_path) if self.backend_mode != "neo4j" else settings.neo4j_uri,
        }

    def _load_local(self) -> None:
        if self.fallback_path.exists():
            try:
                raw = json.loads(self.fallback_path.read_text(encoding="utf-8"))
                self._nodes = raw.get("nodes", {})
                self._edges = raw.get("edges", {})
            except Exception as exc:
                logger.warning("Failed to load local graph file: %s", exc)
                self._nodes, self._edges = {}, {}

    def _save_local(self) -> None:
        self.fallback_path.parent.mkdir(parents=True, exist_ok=True)
        payload = {"nodes": self._nodes, "edges": self._edges}
        self.fallback_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    def clear_repo(self, repo_id: str) -> None:
        to_remove_nodes = [nid for nid, n in self._nodes.items() if n.get("repo_id") == repo_id]
        remove_set = set(to_remove_nodes)
        for nid in to_remove_nodes:
            self._nodes.pop(nid, None)
        to_remove_edges = [
            eid
            for eid, e in self._edges.items()
            if e.get("repo_id") == repo_id or e.get("source") in remove_set or e.get("target") in remove_set
        ]
        for eid in to_remove_edges:
            self._edges.pop(eid, None)
        self._save_local()

        if self._driver:
            try:
                with self._driver.session() as session:
                    session.run("MATCH (n {repo_id: $repo_id}) DETACH DELETE n", repo_id=repo_id)
            except Exception as exc:
                logger.warning("Neo4j clear_repo failed: %s", exc)

    def upsert_node(
        self,
        node_id: str,
        node_type: str,
        label: str,
        repo_id: str,
        properties: Optional[Dict[str, Any]] = None,
        timestamp: Optional[str] = None,
        verification_status: str = "verified",
    ) -> None:
        safe_type = node_type if node_type in NODE_TYPES else "Evidence"
        node = {
            "id": node_id,
            "type": safe_type,
            "label": label,
            "repo_id": repo_id,
            "timestamp": timestamp,
            "verification_status": verification_status,
            "properties": properties or {},
        }
        self._nodes[node_id] = node

    def upsert_edge(
        self,
        source: str,
        target: str,
        edge_type: str,
        repo_id: str,
        source_evidence: str = "",
        timestamp: Optional[str] = None,
        confidence: float = 0.75,
        verification_status: str = "historically_supported",
        epistemic_type: str = "observed",  # observed | inferred_causal | experimentally_supported
        valid_from: Optional[str] = None,
        valid_to: Optional[str] = None,
        properties: Optional[Dict[str, Any]] = None,
    ) -> None:
        safe_edge = edge_type if edge_type in EDGE_TYPES else "RELATED_TO"
        eid = f"{source}|{safe_edge}|{target}"
        self._edges[eid] = {
            "id": eid,
            "source": source,
            "target": target,
            "type": safe_edge,
            "repo_id": repo_id,
            "source_evidence": source_evidence,
            "timestamp": timestamp or valid_from,
            "confidence": round(max(0.0, min(1.0, confidence)), 3),
            "verification_status": verification_status,
            "epistemic_type": epistemic_type,
            "valid_from": valid_from or timestamp,
            "valid_to": valid_to,
            "properties": properties or {},
        }

    def commit(self) -> None:
        self._save_local()
        if self._driver:
            try:
                with self._driver.session() as session:
                    for n in self._nodes.values():
                        label = n["type"]
                        session.run(
                            f"MERGE (x:{label} {{id: $id}}) SET x.label=$label, x.repo_id=$repo_id, "
                            "x.timestamp=$timestamp, x.verification_status=$vs",
                            id=n["id"],
                            label=n["label"],
                            repo_id=n["repo_id"],
                            timestamp=n.get("timestamp"),
                            vs=n.get("verification_status", "verified"),
                        )
                    for e in self._edges.values():
                        etype = e["type"]
                        session.run(
                            f"MATCH (a {{id: $src}}), (b {{id: $tgt}}) "
                            f"MERGE (a)-[r:{etype}]->(b) "
                            "SET r.confidence=$conf, r.epistemic_type=$ep, r.source_evidence=$ev, "
                            "r.timestamp=$ts, r.verification_status=$vs",
                            src=e["source"],
                            tgt=e["target"],
                            conf=e["confidence"],
                            ep=e["epistemic_type"],
                            ev=e["source_evidence"],
                            ts=e.get("timestamp"),
                            vs=e["verification_status"],
                        )
            except Exception as exc:
                logger.warning("Neo4j commit failed (local graph persisted): %s", exc)

    def query(
        self,
        repo_id: Optional[str] = None,
        node_types: Optional[List[str]] = None,
        edge_types: Optional[List[str]] = None,
        search: Optional[str] = None,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        focus_node_id: Optional[str] = None,
        max_nodes: int = 150,
    ) -> Dict[str, Any]:
        nodes = list(self._nodes.values())
        if repo_id:
            nodes = [n for n in nodes if n.get("repo_id") == repo_id]
        if node_types:
            nt_set = set(node_types)
            nodes = [n for n in nodes if n.get("type") in nt_set]
        if search:
            q = search.lower().strip()
            nodes = [
                n
                for n in nodes
                if q in n.get("label", "").lower()
                or q in n.get("type", "").lower()
                or q in json.dumps(n.get("properties", {})).lower()
            ]
        if start_date:
            nodes = [n for n in nodes if not n.get("timestamp") or n["timestamp"] >= start_date]
        if end_date:
            nodes = [n for n in nodes if not n.get("timestamp") or n["timestamp"] <= end_date]

        if focus_node_id and focus_node_id in self._nodes:
            neighbors = {focus_node_id}
            for e in self._edges.values():
                if e["source"] == focus_node_id:
                    neighbors.add(e["target"])
                elif e["target"] == focus_node_id:
                    neighbors.add(e["source"])
            nodes = [n for n in self._nodes.values() if n["id"] in neighbors]

        # Prioritize higher-signal nodes if truncating
        priority = {
            "Repository": 0,
            "Decision": 1,
            "Bug": 2,
            "Invariant": 3,
            "Experiment": 4,
            "Commit": 5,
            "Function": 6,
            "Test": 7,
            "File": 8,
            "Dependency": 9,
        }
        nodes.sort(key=lambda n: (priority.get(n.get("type", ""), 10), -(len(n.get("label", "")))))
        total_matching_nodes = len(nodes)
        nodes = nodes[:max_nodes]
        node_ids = {n["id"] for n in nodes}

        edges = [
            e
            for e in self._edges.values()
            if e["source"] in node_ids and e["target"] in node_ids
        ]
        if edge_types:
            et_set = set(edge_types)
            edges = [e for e in edges if e.get("type") in et_set]
        if start_date:
            edges = [e for e in edges if not e.get("timestamp") or e["timestamp"] >= start_date]
        if end_date:
            edges = [e for e in edges if not e.get("timestamp") or e["timestamp"] <= end_date]

        type_counts: Dict[str, int] = {}
        for n in nodes:
            t = n.get("type", "Other")
            type_counts[t] = type_counts.get(t, 0) + 1

        edge_type_counts: Dict[str, int] = {}
        for e in edges:
            t = e.get("type", "RELATED_TO")
            edge_type_counts[t] = edge_type_counts.get(t, 0) + 1

        return {
            "backend": self.backend_mode,
            "nodes": nodes,
            "edges": edges,
            "stats": {
                "returned_nodes": len(nodes),
                "total_matching_nodes": total_matching_nodes,
                "returned_edges": len(edges),
                "truncated": total_matching_nodes > max_nodes,
                "node_type_counts": type_counts,
                "edge_type_counts": edge_type_counts,
            },
        }


graph_service = TemporalGraphService()
