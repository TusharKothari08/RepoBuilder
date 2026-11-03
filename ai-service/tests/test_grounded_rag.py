"""Unit tests for grounded RAG generation, citation extraction, and fallback modes."""
from app.generation.llm import DeterministicMockLLMProvider, extract_citations
from app.models.schemas import RetrievedChunk

def test_extract_citations():
    chunks = [
        RetrievedChunk(
            chunk_id="repo:src/auth.py:10-30",
            repo_id="repo",
            file_path="src/auth.py",
            language="python",
            start_line=10,
            end_line=30,
            content="def validate_token(token): ...",
            combined_score=0.92
        )
    ]
    text = "The authentication logic is defined in `[src/auth.py:10-30]` where tokens are verified."
    citations = extract_citations(text, chunks)
    assert len(citations) == 1
    assert citations[0].file_path == "src/auth.py"
    assert citations[0].start_line == 10
    assert citations[0].end_line == 30

def test_deterministic_mock_rag_with_context():
    provider = DeterministicMockLLMProvider()
    chunks = [
        RetrievedChunk(
            chunk_id="repo:src/payment.py:15-40",
            repo_id="repo",
            file_path="src/payment.py",
            language="python",
            start_line=15,
            end_line=40,
            content="def process_charge(cust_id, amount):\n    if balance < amount:\n        raise InsufficientFundsError()",
            combined_score=0.88
        )
    ]
    answer, citations, model, is_fallback = provider.generate_answer("How are charges processed?", chunks)
    assert is_fallback is True
    assert "src/payment.py" in answer
    assert len(citations) >= 1
    assert citations[0].file_path == "src/payment.py"

def test_deterministic_mock_rag_insufficient_evidence():
    provider = DeterministicMockLLMProvider()
    # No chunks or near-zero relevance score
    chunks = []
    answer, citations, model, is_fallback = provider.generate_answer("What is quantum entanglement algorithm?", chunks)
    assert "cannot find sufficient evidence" in answer.lower()
    assert len(citations) == 0
