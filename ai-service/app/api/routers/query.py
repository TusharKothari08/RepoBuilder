"""Query and RAG API Router."""
import time
from fastapi import APIRouter, HTTPException
from app.models.schemas import SearchRequest, SearchResponse, QueryRequest, QueryResponse
from app.retrieval.hybrid import HybridRetriever
from app.generation.llm import get_llm_provider
from app.core.config import settings

router = APIRouter(prefix="/api/query", tags=["Query & RAG"])

@router.post("/search", response_model=SearchResponse)
def search_codebase(req: SearchRequest):
    """Hybrid semantic and lexical code search."""
    retriever = HybridRetriever()
    chunks = retriever.retrieve(
        repo_id=req.repo_id,
        query=req.query,
        top_k=req.top_k or 6,
        file_filter=req.file_filter
    )
    return SearchResponse(
        repo_id=req.repo_id,
        query=req.query,
        total_results=len(chunks),
        chunks=chunks
    )

@router.post("/rag", response_model=QueryResponse)
def answer_codebase_query(req: QueryRequest):
    """Full RAG Question Answering pipeline with citations and grounded reasoning."""
    start_time = time.time()
    retriever = HybridRetriever()

    # Retrieve context chunks
    chunks = retriever.retrieve(
        repo_id=req.repo_id,
        query=req.query,
        top_k=req.top_k or settings.DEFAULT_TOP_K,
        file_filter=req.file_filter
    )

    llm_provider = get_llm_provider()
    answer_text, citations, model_name, is_fallback = llm_provider.generate_answer(
        query=req.query,
        chunks=chunks,
        conversation_history=req.conversation_history
    )

    latency = round((time.time() - start_time) * 1000, 2)
    top_score = chunks[0].combined_score if chunks else 0.0

    return QueryResponse(
        repo_id=req.repo_id,
        query=req.query,
        answer=answer_text,
        citations=citations,
        retrieved_chunks=chunks,
        model_used=model_name,
        provider=settings.LLM_PROVIDER,
        latency_ms=latency,
        confidence_score=round(top_score, 4),
        is_fallback_mode=is_fallback
    )
