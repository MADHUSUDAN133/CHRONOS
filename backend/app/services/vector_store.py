from __future__ import annotations

import hashlib
import json
import logging
import math
import re
from collections import Counter
from pathlib import Path
from typing import Any, Dict, List, Optional
import httpx

from app.config import settings

logger = logging.getLogger("chronos.vector")

TOKEN_RE = re.compile(r"[a-zA-Z0-9_]{2,}")
VECTOR_DIM = 128
STOP_WORDS = {
    "the", "and", "for", "that", "this", "with", "from", "are", "was", "were",
    "have", "has", "had", "not", "but", "into", "what", "why", "how", "when",
    "which", "about", "does", "did", "can", "will", "should", "could", "would",
}


def _tokenize(text: str) -> List[str]:
    return [t.lower() for t in TOKEN_RE.findall(text or "") if t.lower() not in STOP_WORDS]


def _hash_embed(text: str, dim: int = VECTOR_DIM) -> List[float]:
    """Deterministic feature-hashing dense vector for Qdrant compatibility when no external embedding model is set."""
    vec = [0.0] * dim
    for tok in _tokenize(text):
        h = int(hashlib.blake2b(tok.encode("utf-8"), digest_size=8).hexdigest(), 16)
        idx = h % dim
        sign = 1.0 if ((h >> 8) & 1) == 0 else -1.0
        vec[idx] += sign
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [round(v / norm, 6) for v in vec]


def _point_uuid(doc_id: str) -> str:
    h = hashlib.md5(doc_id.encode("utf-8")).hexdigest()
    return f"{h[:8]}-{h[8:12]}-{h[12:16]}-{h[16:20]}-{h[20:32]}"


class EvidenceVectorStore:
    """
    Semantic evidence retrieval store.
    Connects to Qdrant over HTTP REST API when QDRANT_URL is configured and reachable;
    otherwise uses a persistent local TF-IDF cosine index.
    """

    def __init__(self, fallback_path: Optional[Path] = None) -> None:
        self.fallback_path = fallback_path or settings.vector_fallback_path
        self._docs: Dict[str, Dict[str, Any]] = {}
        self.backend_mode = "local_tfidf"
        self._load()
        self._try_connect_qdrant()

    def _qdrant_headers(self) -> Dict[str, str]:
        headers = {"Content-Type": "application/json"}
        if settings.qdrant_api_key:
            headers["api-key"] = settings.qdrant_api_key
        return headers

    def _try_connect_qdrant(self) -> None:
        if not settings.qdrant_url:
            return
        base = settings.qdrant_url.rstrip("/")
        col = settings.qdrant_collection
        try:
            with httpx.Client(timeout=3.0) as client:
                r = client.get(f"{base}/collections/{col}", headers=self._qdrant_headers())
                if r.status_code == 404:
                    client.put(
                        f"{base}/collections/{col}",
                        headers=self._qdrant_headers(),
                        json={"vectors": {"size": VECTOR_DIM, "distance": "Cosine"}},
                    ).raise_for_status()
                else:
                    r.raise_for_status()
            self.backend_mode = "qdrant"
            logger.info("Connected to Qdrant collection '%s' at %s", col, base)
        except Exception as exc:
            logger.warning("Qdrant unavailable (%s). Using persistent local TF-IDF index.", exc)
            self.backend_mode = "local_tfidf"

    def status(self) -> Dict[str, Any]:
        return {
            "backend": self.backend_mode,
            "qdrant_configured": bool(settings.qdrant_url),
            "qdrant_url": settings.qdrant_url or "",
            "collection": settings.qdrant_collection,
            "connected": self.backend_mode == "qdrant",
            "indexed_documents": len(self._docs),
        }

    def _load(self) -> None:
        if self.fallback_path.exists():
            try:
                self._docs = json.loads(self.fallback_path.read_text(encoding="utf-8"))
            except Exception:
                self._docs = {}

    def _save(self) -> None:
        self.fallback_path.parent.mkdir(parents=True, exist_ok=True)
        self.fallback_path.write_text(json.dumps(self._docs, indent=2), encoding="utf-8")

    def clear_repo(self, repo_id: str) -> None:
        self._docs = {k: v for k, v in self._docs.items() if v.get("repo_id") != repo_id}
        self._save()
        if self.backend_mode == "qdrant" and settings.qdrant_url:
            base = settings.qdrant_url.rstrip("/")
            col = settings.qdrant_collection
            try:
                with httpx.Client(timeout=4.0) as client:
                    client.post(
                        f"{base}/collections/{col}/points/delete",
                        headers=self._qdrant_headers(),
                        json={"filter": {"must": [{"key": "repo_id", "match": {"value": repo_id}}]}},
                    )
            except Exception as exc:
                logger.warning("Qdrant delete failed for repo %s: %s", repo_id, exc)

    def upsert(self, doc_id: str, repo_id: str, category: str, title: str, text: str, metadata: Dict[str, Any]) -> None:
        self._docs[doc_id] = {
            "id": doc_id,
            "repo_id": repo_id,
            "category": category,
            "title": title,
            "text": text[:2000],
            "metadata": metadata,
        }

    def commit(self) -> None:
        self._save()
        if self.backend_mode == "qdrant" and settings.qdrant_url and self._docs:
            base = settings.qdrant_url.rstrip("/")
            col = settings.qdrant_collection
            points = [
                {
                    "id": _point_uuid(doc["id"]),
                    "vector": _hash_embed(f"{doc.get('title', '')} {doc.get('text', '')}"),
                    "payload": doc,
                }
                for doc in list(self._docs.values())[-500:]
            ]
            try:
                with httpx.Client(timeout=8.0) as client:
                    client.put(
                        f"{base}/collections/{col}/points",
                        headers=self._qdrant_headers(),
                        json={"points": points},
                    ).raise_for_status()
            except Exception as exc:
                logger.warning("Qdrant upsert failed (local fallback kept): %s", exc)

    def search(
        self,
        query: str,
        repo_id: Optional[str] = None,
        category: Optional[str] = None,
        limit: int = 12,
    ) -> List[Dict[str, Any]]:
        if self.backend_mode == "qdrant" and settings.qdrant_url:
            base = settings.qdrant_url.rstrip("/")
            col = settings.qdrant_collection
            must = []
            if repo_id:
                must.append({"key": "repo_id", "match": {"value": repo_id}})
            if category and category != "all":
                must.append({"key": "category", "match": {"value": category}})
            body: Dict[str, Any] = {
                "vector": _hash_embed(query),
                "limit": limit,
                "with_payload": True,
            }
            if must:
                body["filter"] = {"must": must}
            try:
                with httpx.Client(timeout=5.0) as client:
                    r = client.post(f"{base}/collections/{col}/points/search", headers=self._qdrant_headers(), json=body)
                    r.raise_for_status()
                    hits = []
                    for pt in r.json().get("result", []):
                        payload = pt.get("payload") or {}
                        hits.append(dict(payload, score=round(max(0.0, min(1.0, float(pt.get("score", 0.0)))), 3)))
                    if hits:
                        return hits
            except Exception as exc:
                logger.warning("Qdrant search failed, using local TF-IDF: %s", exc)

        # Local TF-IDF cosine retrieval fallback
        q_tokens = _tokenize(query)
        candidates = list(self._docs.values())
        if repo_id:
            candidates = [d for d in candidates if d.get("repo_id") == repo_id]
        if category and category != "all":
            candidates = [d for d in candidates if d.get("category") == category]
        if not candidates:
            return []
        if not q_tokens:
            return [dict(c, score=0.5) for c in candidates[:limit]]

        n_docs = len(candidates)
        df: Counter[str] = Counter()
        doc_tokens: List[Counter[str]] = []
        for c in candidates:
            cnt = Counter(_tokenize(f"{c.get('title', '')} {c.get('text', '')}"))
            doc_tokens.append(cnt)
            for t in cnt:
                df[t] += 1

        q_cnt = Counter(q_tokens)
        results: List[Dict[str, Any]] = []
        for c, d_cnt in zip(candidates, doc_tokens):
            dot = 0.0
            q_norm = 0.0
            d_norm = 0.0
            for t, w in q_cnt.items():
                idf = math.log((n_docs + 1) / (df.get(t, 0) + 1)) + 1.0
                qw = w * idf
                dw = d_cnt.get(t, 0) * idf
                dot += qw * dw
                q_norm += qw * qw
            for t, w in d_cnt.items():
                idf = math.log((n_docs + 1) / (df.get(t, 0) + 1)) + 1.0
                d_norm += (w * idf) ** 2
            score = (dot / (math.sqrt(q_norm) * math.sqrt(d_norm))) if q_norm and d_norm else 0.0
            if score > 0 or len(results) < 3:
                results.append(dict(c, score=round(min(1.0, score), 3)))

        results.sort(key=lambda r: r["score"], reverse=True)
        return results[:limit]


vector_store = EvidenceVectorStore()
