"""Persistent Vector Store implementation with cosine similarity search and metadata filtering."""
import os
import json
import math
import threading
from typing import List, Dict, Any, Optional, Tuple
from app.core.config import settings

class PersistentVectorStore:
    _instance = None
    _lock = threading.Lock()

    def __init__(self, base_dir: str = settings.VECTOR_STORE_DIR):
        self.base_dir = base_dir
        os.makedirs(self.base_dir, exist_ok=True)
        # In-memory cache of loaded indices: {repo_id: {"chunks": [...], "vectors": [[...]]}}
        self._cache: Dict[str, Dict[str, Any]] = {}
        self._cache_lock = threading.Lock()
        self._load_existing_indices()

    @classmethod
    def get_instance(cls):
        with cls._lock:
            if cls._instance is None:
                cls._instance = cls()
            return cls._instance

    def _repo_path(self, repo_id: str) -> str:
        # Sanitize repo_id to prevent path traversal
        safe_id = "".join(c for c in repo_id if c.isalnum() or c in ("-", "_", "."))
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
                except Exception:
                    pass

    def save_repository_index(
        self,
        repo_id: str,
        repo_name: str,
        chunks: List[Dict[str, Any]],
        vectors: List[List[float]],
        commit_sha: str = "HEAD"
    ):
        """Persist chunks and vectors to disk."""
        data = {
            "repo_id": repo_id,
            "repo_name": repo_name,
            "commit_sha": commit_sha,
            "total_chunks": len(chunks),
            "chunks": chunks,
            "vectors": vectors
        }
        filepath = self._repo_path(repo_id)
        with open(filepath, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False)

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
        file_filter: Optional[str] = None
    ) -> List[Tuple[Dict[str, Any], float]]:
        """
        Calculates cosine similarity between query vector and stored chunk vectors.
        Returns list of (chunk_dict, score) sorted descending.
        """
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

            # Dot product (both vectors are normalized)
            dot = sum(q * v for q, v in zip(query_vector, vec))
            # Cosine similarity bound to [0, 1]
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
                    "commit_sha": item.get("commit_sha", "HEAD")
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
