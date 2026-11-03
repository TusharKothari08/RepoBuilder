"""Unit tests for embedding providers and vector representations."""
import math
from app.embeddings.provider import DeterministicMockEmbeddingProvider

def test_deterministic_embedding_properties():
    provider = DeterministicMockEmbeddingProvider(dimension=384)
    assert provider.dimension == 384

    vec1 = provider.embed_query("process_charge payment gateway")
    vec2 = provider.embed_query("process_charge payment gateway")
    vec3 = provider.embed_query("user authentication session token")

    # Determinism: same input yields exact same vector
    assert vec1 == vec2

    # Vector length
    assert len(vec1) == 384

    # L2 unit normalization check
    norm = math.sqrt(sum(x * x for x in vec1))
    assert abs(norm - 1.0) < 1e-4

    # Similarity check: identical text similarity is 1.0
    dot_identical = sum(a * b for a, b in zip(vec1, vec2))
    assert abs(dot_identical - 1.0) < 1e-4

    # Distinct text produces different vector
    assert vec1 != vec3

def test_embed_documents_batch():
    provider = DeterministicMockEmbeddingProvider(dimension=384)
    docs = ["def login(): pass", "def logout(): pass", "class Payment: pass"]
    vectors = provider.embed_documents(docs)
    assert len(vectors) == 3
    for v in vectors:
        assert len(v) == 384
