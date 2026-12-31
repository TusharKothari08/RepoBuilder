"""Embedding provider interfaces and real production implementations."""
import hashlib
import math
import re
import time
from abc import ABC, abstractmethod
from typing import List

import httpx

from app.core.config import settings
from app.core.logging_config import get_logger
from app.core.metrics import PROVIDER_CALLS_TOTAL, PROVIDER_LATENCY_SECONDS

logger = get_logger("repopilot.embeddings")


class BaseEmbeddingProvider(ABC):
    @abstractmethod
    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        """Embed a list of text documents."""
        pass

    @abstractmethod
    def embed_query(self, text: str) -> List[float]:
        """Embed a single query string."""
        pass

    @property
    @abstractmethod
    def dimension(self) -> int:
        pass


def _post_with_retries(url: str, headers: dict, json_payload: dict, timeout: float, max_retries: int) -> dict:
    last_exc = None
    for attempt in range(max_retries + 1):
        try:
            with httpx.Client(timeout=timeout) as client:
                resp = client.post(url, headers=headers, json=json_payload)
                resp.raise_for_status()
                return resp.json()
        except httpx.HTTPError as exc:
            last_exc = exc
            if attempt < max_retries:
                time.sleep(0.5 * (2 ** attempt))
    raise RuntimeError(f"Embedding provider HTTP request failed after {max_retries + 1} attempts: {last_exc}") from last_exc


class OpenAIEmbeddingProvider(BaseEmbeddingProvider):
    """OpenAI embeddings using text-embedding-3-small (or configured model)."""

    def __init__(self, api_key: str, model_name: str = "text-embedding-3-small", base_url: str = "https://api.openai.com/v1"):
        if not api_key:
            raise ValueError("OPENAI_API_KEY is required for OpenAIEmbeddingProvider.")
        self.api_key = api_key
        self.model_name = model_name
        self.base_url = base_url.rstrip("/")
        self._dim = 3072 if "large" in model_name else 1536

    @property
    def dimension(self) -> int:
        return self._dim

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []
        url = f"{self.base_url}/embeddings"
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}",
        }
        vectors: List[List[float]] = []
        batch_size = 64
        start = time.time()
        try:
            for i in range(0, len(texts), batch_size):
                batch = texts[i : i + batch_size]
                body = _post_with_retries(
                    url,
                    headers,
                    {"input": batch, "model": self.model_name},
                    settings.HTTP_TIMEOUT_SECONDS,
                    settings.HTTP_MAX_RETRIES,
                )
                items = sorted(body["data"], key=lambda x: x.get("index", 0))
                vectors.extend(item["embedding"] for item in items)
            PROVIDER_CALLS_TOTAL.labels(kind="embedding", provider="openai", status="success").inc()
        except Exception:
            PROVIDER_CALLS_TOTAL.labels(kind="embedding", provider="openai", status="error").inc()
            raise
        finally:
            PROVIDER_LATENCY_SECONDS.labels(kind="embedding", provider="openai").observe(time.time() - start)
        if vectors:
            self._dim = len(vectors[0])
        return vectors

    def embed_query(self, text: str) -> List[float]:
        return self.embed_documents([text])[0]


class GeminiEmbeddingProvider(BaseEmbeddingProvider):
    """Google Gemini embeddings via Generative Language API."""

    def __init__(self, api_key: str, model_name: str = "text-embedding-004"):
        if not api_key:
            raise ValueError("GEMINI_API_KEY is required for GeminiEmbeddingProvider.")
        self.api_key = api_key
        self.model_name = model_name if model_name.startswith("models/") else f"models/{model_name}"
        self._dim = 768

    @property
    def dimension(self) -> int:
        return self._dim

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []
        url = f"https://generativelanguage.googleapis.com/v1beta/{self.model_name}:batchEmbedContents"
        headers = {
            "Content-Type": "application/json",
            "x-goog-api-key": self.api_key,
        }
        vectors: List[List[float]] = []
        start = time.time()
        try:
            for i in range(0, len(texts), 50):
                batch = texts[i : i + 50]
                payload = {
                    "requests": [
                        {"model": self.model_name, "content": {"parts": [{"text": t}]}}
                        for t in batch
                    ]
                }
                body = _post_with_retries(
                    url,
                    headers,
                    payload,
                    settings.HTTP_TIMEOUT_SECONDS,
                    settings.HTTP_MAX_RETRIES,
                )
                vectors.extend(item["values"] for item in body["embeddings"])
            PROVIDER_CALLS_TOTAL.labels(kind="embedding", provider="gemini", status="success").inc()
        except Exception:
            PROVIDER_CALLS_TOTAL.labels(kind="embedding", provider="gemini", status="error").inc()
            raise
        finally:
            PROVIDER_LATENCY_SECONDS.labels(kind="embedding", provider="gemini").observe(time.time() - start)
        if vectors:
            self._dim = len(vectors[0])
        return vectors

    def embed_query(self, text: str) -> List[float]:
        return self.embed_documents([text])[0]


class OllamaEmbeddingProvider(BaseEmbeddingProvider):
    """Self-hosted local embeddings via Ollama (/api/embed)."""

    def __init__(self, base_url: str = "http://localhost:11434", model_name: str = "nomic-embed-text"):
        self.base_url = base_url.rstrip("/")
        self.model_name = model_name
        self._dim = settings.EMBEDDING_DIMENSION

    @property
    def dimension(self) -> int:
        return self._dim

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []
        url = f"{self.base_url}/api/embed"
        start = time.time()
        try:
            body = _post_with_retries(
                url,
                {"Content-Type": "application/json"},
                {"model": self.model_name, "input": texts},
                settings.HTTP_TIMEOUT_SECONDS,
                settings.HTTP_MAX_RETRIES,
            )
            vectors = body["embeddings"]
            PROVIDER_CALLS_TOTAL.labels(kind="embedding", provider="ollama", status="success").inc()
        except Exception:
            PROVIDER_CALLS_TOTAL.labels(kind="embedding", provider="ollama", status="error").inc()
            raise
        finally:
            PROVIDER_LATENCY_SECONDS.labels(kind="embedding", provider="ollama").observe(time.time() - start)
        if vectors:
            self._dim = len(vectors[0])
        return vectors

    def embed_query(self, text: str) -> List[float]:
        return self.embed_documents([text])[0]


class FastEmbedEmbeddingProvider(BaseEmbeddingProvider):
    """Real local neural embeddings via fastembed (e.g. BAAI/bge-small-en-v1.5)."""

    def __init__(self, model_name: str = "BAAI/bge-small-en-v1.5"):
        try:
            from fastembed import TextEmbedding
        except ImportError as exc:
            raise RuntimeError(
                "fastembed is not installed. Install it with `pip install fastembed` "
                "or set EMBEDDING_PROVIDER to 'openai', 'gemini', or 'ollama'."
            ) from exc
        self._model = TextEmbedding(model_name=model_name)
        self._dim = settings.EMBEDDING_DIMENSION

    @property
    def dimension(self) -> int:
        return self._dim

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []
        start = time.time()
        try:
            vectors = [vec.tolist() for vec in self._model.embed(texts)]
            PROVIDER_CALLS_TOTAL.labels(kind="embedding", provider="fastembed", status="success").inc()
        except Exception:
            PROVIDER_CALLS_TOTAL.labels(kind="embedding", provider="fastembed", status="error").inc()
            raise
        finally:
            PROVIDER_LATENCY_SECONDS.labels(kind="embedding", provider="fastembed").observe(time.time() - start)
        if vectors:
            self._dim = len(vectors[0])
        return vectors

    def embed_query(self, text: str) -> List[float]:
        return self.embed_documents([text])[0]


class SentenceTransformersEmbeddingProvider(BaseEmbeddingProvider):
    """Real local neural embeddings via sentence-transformers."""

    def __init__(self, model_name: str = "BAAI/bge-small-en-v1.5"):
        try:
            from sentence_transformers import SentenceTransformer
        except ImportError as exc:
            raise RuntimeError(
                "sentence-transformers is not installed. Install it with `pip install sentence-transformers` "
                "or choose another EMBEDDING_PROVIDER."
            ) from exc
        self._model = SentenceTransformer(model_name)
        self._dim = int(self._model.get_sentence_embedding_dimension())

    @property
    def dimension(self) -> int:
        return self._dim

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []
        start = time.time()
        try:
            vectors = self._model.encode(texts, normalize_embeddings=True).tolist()
            PROVIDER_CALLS_TOTAL.labels(kind="embedding", provider="sentence_transformers", status="success").inc()
        except Exception:
            PROVIDER_CALLS_TOTAL.labels(kind="embedding", provider="sentence_transformers", status="error").inc()
            raise
        finally:
            PROVIDER_LATENCY_SECONDS.labels(kind="embedding", provider="sentence_transformers").observe(
                time.time() - start
            )
        return vectors

    def embed_query(self, text: str) -> List[float]:
        return self.embed_documents([text])[0]


class DeterministicMockEmbeddingProvider(BaseEmbeddingProvider):
    """
    Deterministic hashing embedding provider strictly for offline unit tests.
    Disabled in production unless ALLOW_MOCK_PROVIDERS=true is explicitly set.
    """

    def __init__(self, dimension: int = 384):
        self._dim = dimension

    @property
    def dimension(self) -> int:
        return self._dim

    def _text_to_vector(self, text: str) -> List[float]:
        vector = [0.0] * self._dim
        clean_text = text.lower()
        tokens = re.findall(r"[a-zA-Z0-9_]+", clean_text)

        ngrams = list(tokens)
        for token in tokens:
            if len(token) > 4:
                ngrams.append(token[:4])
                ngrams.append(token[-4:])

        for token in ngrams:
            token_bytes = token.encode("utf-8")
            h1 = int(hashlib.md5(token_bytes).hexdigest()[:8], 16)
            h2 = int(hashlib.sha256(token_bytes).hexdigest()[:8], 16)

            idx = h1 % self._dim
            sign = 1.0 if (h2 % 2 == 0) else -1.0
            vector[idx] += sign

        norm = math.sqrt(sum(x * x for x in vector))
        if norm > 1e-9:
            vector = [x / norm for x in vector]
        else:
            vector = [1.0 / math.sqrt(self._dim)] * self._dim

        return vector

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return [self._text_to_vector(t) for t in texts]

    def embed_query(self, text: str) -> List[float]:
        return self._text_to_vector(text)


_cached_provider: BaseEmbeddingProvider | None = None
_cached_provider_key: str | None = None


def get_embedding_provider() -> BaseEmbeddingProvider:
    """Factory to retrieve the configured real embedding provider (no silent mock fallback)."""
    global _cached_provider, _cached_provider_key

    provider_name = settings.EMBEDDING_PROVIDER.lower()
    cache_key = f"{provider_name}:{settings.EMBEDDING_MODEL_NAME}:{settings.ALLOW_MOCK_PROVIDERS}"
    if _cached_provider is not None and _cached_provider_key == cache_key:
        return _cached_provider

    if provider_name == "openai":
        if not settings.OPENAI_API_KEY:
            raise RuntimeError("EMBEDDING_PROVIDER='openai' requires OPENAI_API_KEY to be set.")
        provider: BaseEmbeddingProvider = OpenAIEmbeddingProvider(
            api_key=settings.OPENAI_API_KEY,
            model_name=settings.EMBEDDING_MODEL_NAME if "embed" in settings.EMBEDDING_MODEL_NAME else "text-embedding-3-small",
            base_url=settings.OPENAI_BASE_URL,
        )
    elif provider_name == "gemini":
        if not settings.GEMINI_API_KEY:
            raise RuntimeError("EMBEDDING_PROVIDER='gemini' requires GEMINI_API_KEY to be set.")
        provider = GeminiEmbeddingProvider(
            api_key=settings.GEMINI_API_KEY,
            model_name=settings.EMBEDDING_MODEL_NAME if "embed" in settings.EMBEDDING_MODEL_NAME else "text-embedding-004",
        )
    elif provider_name == "ollama":
        provider = OllamaEmbeddingProvider(
            base_url=settings.OLLAMA_BASE_URL,
            model_name=settings.EMBEDDING_MODEL_NAME if "embed" in settings.EMBEDDING_MODEL_NAME else "nomic-embed-text",
        )
    elif provider_name == "fastembed":
        provider = FastEmbedEmbeddingProvider(model_name=settings.EMBEDDING_MODEL_NAME)
    elif provider_name == "sentence_transformers":
        provider = SentenceTransformersEmbeddingProvider(model_name=settings.EMBEDDING_MODEL_NAME)
    elif provider_name == "deterministic_mock":
        if settings.is_production and not settings.ALLOW_MOCK_PROVIDERS:
            raise RuntimeError(
                "Mock embedding provider is forbidden in production. "
                "Configure a real EMBEDDING_PROVIDER ('openai', 'gemini', 'fastembed', 'sentence_transformers', or 'ollama')."
            )
        logger.warning("Using DeterministicMockEmbeddingProvider (non-production mode).")
        provider = DeterministicMockEmbeddingProvider(dimension=settings.EMBEDDING_DIMENSION)
    else:
        raise RuntimeError(f"Unknown EMBEDDING_PROVIDER: '{settings.EMBEDDING_PROVIDER}'")

    _cached_provider = provider
    _cached_provider_key = cache_key
    return provider
