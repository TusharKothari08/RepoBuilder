"""Qdrant dedicated vector database backend for RepoPilot AI."""
import hashlib
import math
import uuid
from typing import Any, Dict, List, Optional, Tuple

from app.core.config import settings
from app.core.logging_config import get_logger

logger = get_logger("repopilot.vectorstore.qdrant")


def _chunk_id_to_uuid(chunk_id: str) -> str:
    """Deterministically map a string chunk_id to a UUID for Qdrant point IDs."""
    digest = hashlib.sha256(chunk_id.encode("utf-8")).digest()[:16]
    return str(uuid.UUID(bytes=digest))


class QdrantVectorStore:
    """
    Production vector store backed by Qdrant.
    Supports persistent collections, payload indexing on repo_id, batched upserts,
    filtered cosine similarity search, and full repository deletion.
    """

    def __init__(
        self,
        url: str = settings.QDRANT_URL,
        api_key: Optional[str] = settings.QDRANT_API_KEY,
        collection_name: str = settings.QDRANT_COLLECTION_NAME,
        timeout: int = settings.QDRANT_TIMEOUT_SECONDS,
    ):
        try:
            from qdrant_client import QdrantClient
            from qdrant_client.http import models as qmodels
        except ImportError as exc:
            raise RuntimeError(
                "qdrant-client is required when VECTOR_STORE_BACKEND='qdrant'. "
                "Install it with `pip install qdrant-client`."
            ) from exc

        self._qmodels = qmodels
        self.url = url
        self.collection_name = collection_name
        self.client = QdrantClient(url=url, api_key=api_key, timeout=timeout)
        self._vector_size: Optional[int] = None

    def _ensure_collection(self, vector_size: int) -> None:
        if self._vector_size == vector_size:
            return
        if not self.client.collection_exists(self.collection_name):
            logger.info(
                "Creating Qdrant collection",
                extra={"collection": self.collection_name, "dimension": vector_size},
            )
            self.client.create_collection(
                collection_name=self.collection_name,
                vectors_config=self._qmodels.VectorParams(
                    size=vector_size,
                    distance=self._qmodels.Distance.COSINE,
                ),
            )
            # Create payload index for fast tenant/repository isolation
            self.client.create_payload_index(
                collection_name=self.collection_name,
                field_name="repo_id",
                field_schema=self._qmodels.PayloadSchemaType.KEYWORD,
            )
            self.client.create_payload_index(
                collection_name=self.collection_name,
                field_name="file_path",
                field_schema=self._qmodels.PayloadSchemaType.KEYWORD,
            )
        self._vector_size = vector_size

    def ping(self) -> Dict[str, Any]:
        try:
            info = self.client.get_collections()
            return {
                "backend": "qdrant",
                "status": "CONNECTED",
                "url": self.url,
                "collection": self.collection_name,
                "collections_count": len(info.collections),
            }
        except Exception as exc:
            logger.error("Qdrant health check failed", extra={"error": str(exc)})
            return {
                "backend": "qdrant",
                "status": "DISCONNECTED",
                "url": self.url,
                "error": str(exc),
            }

    def save_repository_index(
        self,
        repo_id: str,
        repo_name: str,
        chunks: List[Dict[str, Any]],
        vectors: List[List[float]],
        commit_sha: str = "HEAD",
    ) -> None:
        if not chunks or not vectors:
            return

        vector_size = len(vectors[0])
        self._ensure_collection(vector_size)

        # Delete stale points for this repo_id before upserting updated index
        self.delete_repository(repo_id)

        points = []
        for chunk, vec in zip(chunks, vectors):
            payload = dict(chunk)
            payload["repo_id"] = repo_id
            payload["repo_name"] = repo_name
            payload["commit_sha"] = commit_sha
            points.append(
                self._qmodels.PointStruct(
                    id=_chunk_id_to_uuid(chunk["chunk_id"]),
                    vector=vec,
                    payload=payload,
                )
            )

        batch_size = 128
        for i in range(0, len(points), batch_size):
            self.client.upsert(
                collection_name=self.collection_name,
                points=points[i : i + batch_size],
                wait=True,
            )

        logger.info(
            "Saved repository index to Qdrant",
            extra={"repo_id": repo_id, "chunks": len(points), "dimension": vector_size},
        )

    def _repo_filter(self, repo_id: str, file_filter: Optional[str] = None):
        must = [
            self._qmodels.FieldCondition(
                key="repo_id",
                match=self._qmodels.MatchValue(value=repo_id),
            )
        ]
        if file_filter:
            must.append(
                self._qmodels.FieldCondition(
                    key="file_path",
                    match=self._qmodels.MatchText(text=file_filter),
                )
            )
        return self._qmodels.Filter(must=must)

    def get_repository_data(self, repo_id: str) -> Optional[Dict[str, Any]]:
        if not self.client.collection_exists(self.collection_name):
            return None

        chunks: List[Dict[str, Any]] = []
        offset = None
        repo_name = repo_id
        commit_sha = "HEAD"

        while True:
            records, next_offset = self.client.scroll(
                collection_name=self.collection_name,
                scroll_filter=self._repo_filter(repo_id),
                limit=256,
                offset=offset,
                with_payload=True,
                with_vectors=False,
            )
            for rec in records:
                payload = dict(rec.payload or {})
                repo_name = payload.get("repo_name", repo_name)
                commit_sha = payload.get("commit_sha", commit_sha)
                chunks.append(payload)
            if next_offset is None:
                break
            offset = next_offset

        if not chunks:
            return None

        return {
            "repo_id": repo_id,
            "repo_name": repo_name,
            "commit_sha": commit_sha,
            "total_chunks": len(chunks),
            "chunks": chunks,
        }

    def search_dense(
        self,
        repo_id: str,
        query_vector: List[float],
        top_k: int = 10,
        file_filter: Optional[str] = None,
    ) -> List[Tuple[Dict[str, Any], float]]:
        if not self.client.collection_exists(self.collection_name):
            return []

        q_filter = self._repo_filter(repo_id, file_filter=file_filter)

        # Support both qdrant-client >=1.10 query_points and legacy search
        if hasattr(self.client, "query_points"):
            response = self.client.query_points(
                collection_name=self.collection_name,
                query=query_vector,
                query_filter=q_filter,
                limit=top_k,
                with_payload=True,
            )
            hits = response.points
        else:
            hits = self.client.search(
                collection_name=self.collection_name,
                query_vector=query_vector,
                query_filter=q_filter,
                limit=top_k,
                with_payload=True,
            )

        results: List[Tuple[Dict[str, Any], float]] = []
        for hit in hits:
            payload = dict(hit.payload or {})
            raw_score = float(hit.score)
            # Map cosine similarity [-1, 1] -> [0, 1]
            similarity = max(0.0, min(1.0, (raw_score + 1.0) / 2.0)) if not math.isnan(raw_score) else 0.0
            results.append((payload, similarity))
        return results

    def list_indexed_repositories(self) -> List[Dict[str, Any]]:
        if not self.client.collection_exists(self.collection_name):
            return []

        repo_map: Dict[str, Dict[str, Any]] = {}
        offset = None
        while True:
            records, next_offset = self.client.scroll(
                collection_name=self.collection_name,
                limit=256,
                offset=offset,
                with_payload=["repo_id", "repo_name", "commit_sha"],
                with_vectors=False,
            )
            for rec in records:
                payload = rec.payload or {}
                rid = payload.get("repo_id")
                if not rid:
                    continue
                if rid not in repo_map:
                    repo_map[rid] = {
                        "repo_id": rid,
                        "repo_name": payload.get("repo_name", rid),
                        "total_chunks": 0,
                        "commit_sha": payload.get("commit_sha", "HEAD"),
                    }
                repo_map[rid]["total_chunks"] += 1
            if next_offset is None:
                break
            offset = next_offset

        return list(repo_map.values())

    def delete_repository(self, repo_id: str) -> bool:
        if not self.client.collection_exists(self.collection_name):
            return False

        self.client.delete(
            collection_name=self.collection_name,
            points_selector=self._qmodels.FilterSelector(
                filter=self._repo_filter(repo_id)
            ),
            wait=True,
        )
        return True
