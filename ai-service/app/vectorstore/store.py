"""Vector Store abstraction with Qdrant production backend and explicit local JSON dev/test store."""
import json
import math
import os
import threading
from typing import Any, Dict, List, Optional, Tuple

from app.core.config import settings
from app.core.logging_config import get_logger

logger = get_logger("repopilot.vectorstore")


class PersistentVectorStore:
    """
    Local JSON-backed vector store for unit tests and explicit local development
    (`VECTOR_STORE_BACKEND=local`). For production deployments, use `QdrantVectorStore`.
    """

    _instance = None
    _lock = threading.Lock()

    def __init__(self, base_dir: str = settings.VECTOR_STORE_DIR):
        self.base_dir = base_dir
        os.makedirs(self.base_dir, exist_ok=True)
        self._cache: Dict[str, Dict[str, Any]] = {}
        self._cache_lock = threading.Lock()
        self._load_existing_indices()

    @classmethod
    def get_instance(cls):
        """Returns the configured singleton vector store backend (Qdrant or local)."""
        with cls._lock:
            if cls._instance is None:
                backend = settings.VECTOR_STORE_BACKEND.lower()
                if backend == "qdrant":
                    from app.vectorstore.qdrant_store import QdrantVectorStore

                    logger.info(
                        "Initializing Qdrant vector store backend",
                        extra={"url": settings.QDRANT_URL, "collection": settings.QDRANT_COLLECTION_NAME},
                    )
                    cls._instance = QdrantVectorStore()
                elif backend == "local":
                    logger.warning(
                        "Using local JSON vector store backend (intended for dev/testing only)."
                    )
                    cls._instance = cls()
                else:
                    raise RuntimeError(
                        f"Unsupported VECTOR_STORE_BACKEND='{settings.VECTOR_STORE_BACKEND}'. "
                        "Use 'qdrant' or 'local'."
                    )
            return cls._instance

    @classmethod
    def reset_instance(cls) -> None:
        """Reset singleton instance (useful in tests when changing config)."""
        with cls._lock:
            cls._instance = None

    def ping(self) -> Dict[str, Any]:
        return {
            "backend": "local_json",
            "status": "CONNECTED",
            "path": self.base_dir,
            "indexed_repos": len(self._cache),
        }

    def _repo_path(self, repo_id: str) -> str:
        safe_id = "".join(c for c in repo_id if c.isalnum() or c in ("-", "_", "."))
        if not safe_id:
            raise ValueError("Invalid repo_id")
        return os.path.join(self.base_dir, f"{safe_id}.json")

    def _load_existing_indices(self):
        for filename in os.listdir(self.base_dir):
            if filename.endswith(".json"):
                repo_id = filename[:-5]
                filepath = os.path.join(self.base_dir, filename)
                try:
                    with open(filepath, "r", encoding="utf-8") as f:
                        data = json.load(f)
                        self._cache[repo_id] = data
                except Exception as exc:
                    logger.warning("Failed to load local vector index", extra={"file": filename, "error": str(exc)})

    def save_repository_index(
        self,
        repo_id: str,
        repo_name: str,
        chunks: List[Dict[str, Any]],
        vectors: List[List[float]],
        commit_sha: str = "HEAD",
    ):
        data = {
            "repo_id": repo_id,
            "repo_name": repo_name,
            "commit_sha": commit_sha,
            "total_chunks": len(chunks),
            "chunks": chunks,
            "vectors": vectors,
        }
        filepath = self._repo_path(repo_id)
        tmp_path = f"{filepath}.tmp"
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False)
        os.replace(tmp_path, filepath)

        with self._cache_lock:
            self._cache[repo_id] = data

    def get_repository_data(self, repo_id: str) -> Optional[Dict[str, Any]]:
        with self._cache_lock:
            if repo_id in self._cache:
                return self._cache[repo_id]

        filepath = self._repo_path(repo_id)
        if os.path.exists(filepath):
            with open(filepath, "r", encoding="utf-8") as f:
                data = json.load(f)
                with self._cache_lock:
                    self._cache[repo_id] = data
                return data
        return None

    def search_dense(
        self,
        repo_id: str,
        query_vector: List[float],
        top_k: int = 10,
        file_filter: Optional[str] = None,
    ) -> List[Tuple[Dict[str, Any], float]]:
        repo_data = self.get_repository_data(repo_id)
        if not repo_data or "chunks" not in repo_data or "vectors" not in repo_data:
            return []

        chunks = repo_data["chunks"]
        vectors = repo_data["vectors"]

        results = []
        q_norm = math.sqrt(sum(x * x for x in query_vector))
        if q_norm < 1e-9:
            q_norm = 1.0

        for idx, vec in enumerate(vectors):
            chunk = chunks[idx]
            if file_filter and file_filter not in chunk.get("file_path", ""):
                continue
            v_norm = math.sqrt(sum(x * x for x in vec))
            denom = (q_norm * v_norm) if v_norm > 1e-9 else 1.0
            dot = sum(q * v for q, v in zip(query_vector, vec)) / denom
            similarity = max(0.0, min(1.0, (dot + 1.0) / 2.0))
            results.append((chunk, similarity))

        results.sort(key=lambda x: x[1], reverse=True)
        return results[:top_k]

    def list_indexed_repositories(self) -> List[Dict[str, Any]]:
        with self._cache_lock:
            return [
                {
                    "repo_id": item["repo_id"],
                    "repo_name": item.get("repo_name", item["repo_id"]),
                    "total_chunks": item.get("total_chunks", len(item.get("chunks", []))),
                    "commit_sha": item.get("commit_sha", "HEAD"),
                }
                for item in self._cache.values()
            ]

    def delete_repository(self, repo_id: str) -> bool:
        filepath = self._repo_path(repo_id)
        with self._cache_lock:
            self._cache.pop(repo_id, None)
        if os.path.exists(filepath):
            os.remove(filepath)
            return True
        return False
