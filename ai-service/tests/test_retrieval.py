"""Unit tests for hybrid retrieval, lexical BM25 matching, and vector storage."""
import os
import shutil
from app.vectorstore.store import PersistentVectorStore
from app.embeddings.provider import DeterministicMockEmbeddingProvider
from app.retrieval.hybrid import HybridRetriever, LexicalBM25Searcher

def test_lexical_bm25_scoring():
    chunks = [
        {"file_path": "src/payment.py", "symbol_name": "charge", "content": "def charge(customer_id, amount): pass"},
        {"file_path": "src/auth.py", "symbol_name": "login", "content": "def login(username, password): pass"},
        {"file_path": "src/errors.py", "symbol_name": "error", "content": "class InsufficientFundsError(Exception): pass"}
    ]
    bm25 = LexicalBM25Searcher(chunks)
    scores = bm25.score("charge payment customer")
    assert scores[0] > scores[1]
    assert scores[0] > scores[2]

def test_hybrid_retriever_end_to_end(tmp_path):
    test_db_dir = str(tmp_path / "test_vec_store")
    vstore = PersistentVectorStore(base_dir=test_db_dir)
    embedder = DeterministicMockEmbeddingProvider()

    test_chunks = [
        {
            "chunk_id": "test_repo:src/auth.py:1-20",
            "repo_id": "test_repo",
            "file_path": "src/auth.py",
            "language": "python",
            "start_line": 1,
            "end_line": 20,
            "content": "def validate_token(token): return verify_signature(token)",
            "symbol_name": "validate_token"
        },
        {
            "chunk_id": "test_repo:src/payment.py:1-25",
            "repo_id": "test_repo",
            "file_path": "src/payment.py",
            "language": "python",
            "start_line": 1,
            "end_line": 25,
            "content": "def process_refund(tx_id): refund_account(tx_id)",
            "symbol_name": "process_refund"
        }
    ]
    texts = [f"{c['file_path']} {c['content']}" for c in test_chunks]
    vectors = embedder.embed_documents(texts)
    vstore.save_repository_index("test_repo", "test_repo", test_chunks, vectors)

    retriever = HybridRetriever(vector_store=vstore)
    results = retriever.retrieve("test_repo", "how does validate_token work?", top_k=2)

    assert len(results) == 2
    assert results[0].file_path == "src/auth.py"
    assert results[0].start_line == 1
    assert results[0].end_line == 20
    assert results[0].combined_score >= results[1].combined_score
