"""Embedding provider interfaces and implementations."""
import math
import hashlib
import re
from typing import List
from abc import ABC, abstractmethod
from app.core.config import settings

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


class DeterministicMockEmbeddingProvider(BaseEmbeddingProvider):
    """
    Deterministic, high-performance mock embedding provider.
    Produces stable 384-dimensional unit vectors using character/subword n-grams and hashing.
    Enables instant offline local runs and full test suites without external API keys or heavy model downloads.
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
        
        # Subword n-grams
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

        # L2 normalize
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


class OpenAIEmbeddingProvider(BaseEmbeddingProvider):
    """OpenAI embeddings using text-embedding-3-small or configured model."""
    def __init__(self, api_key: str, model_name: str = "text-embedding-3-small"):
        self.api_key = api_key
        self.model_name = model_name
        self._dim = 1536

    @property
    def dimension(self) -> int:
        return self._dim

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        import urllib.request
        import json
        url = "https://api.openai.com/v1/embeddings"
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}"
        }
        data = json.dumps({"input": texts, "model": self.model_name}).encode("utf-8")
        req = urllib.request.Request(url, data=data, headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=30) as resp:
            body = json.loads(resp.read().decode("utf-8"))
            return [item["embedding"] for item in body["data"]]

    def embed_query(self, text: str) -> List[float]:
        return self.embed_documents([text])[0]


def get_embedding_provider() -> BaseEmbeddingProvider:
    """Factory to retrieve configured embedding provider."""
    provider_name = settings.EMBEDDING_PROVIDER.lower()
    if provider_name == "openai" and settings.OPENAI_API_KEY:
        try:
            return OpenAIEmbeddingProvider(api_key=settings.OPENAI_API_KEY)
        except Exception:
            return DeterministicMockEmbeddingProvider(dimension=settings.EMBEDDING_DIMENSION)
    
    # Default to deterministic mock provider
    return DeterministicMockEmbeddingProvider(dimension=settings.EMBEDDING_DIMENSION)
