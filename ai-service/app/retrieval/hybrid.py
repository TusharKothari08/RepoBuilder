"""Hybrid Retrieval Engine combining Dense Semantic Search and Lexical BM25 Matching."""
import re
import math
from typing import List, Dict, Any, Optional
from collections import Counter
from app.vectorstore.store import PersistentVectorStore
from app.embeddings.provider import get_embedding_provider
from app.models.schemas import RetrievedChunk
from app.core.config import settings

def tokenize_code(text: str) -> List[str]:
    """Tokenize source code into identifiers, words, camelCase and snake_case components."""
    # Split on whitespace and punctuation
    raw_tokens = re.findall(r"[a-zA-Z0-9_]+", text.lower())
    subtokens = []
    for token in raw_tokens:
        subtokens.append(token)
        # Split snake_case
        if "_" in token:
            subtokens.extend([part for part in token.split("_") if part])
        # Split camelCase
        camel_parts = re.findall(r"[A-Z]?[a-z]+|[A-Z]+(?=[A-Z][a-z]|\d|\W|$)|\d+", token)
        if len(camel_parts) > 1:
            subtokens.extend([p.lower() for p in camel_parts])
    return subtokens

class LexicalBM25Searcher:
    """Lightweight in-memory BM25 ranker for code chunks."""
    def __init__(self, chunks: List[Dict[str, Any]], k1: float = 1.5, b: float = 0.75):
        self.chunks = chunks
        self.k1 = k1
        self.b = b
        self.corpus_size = len(chunks)
        self.doc_lens = []
        self.doc_term_freqs = []
        self.doc_freqs = Counter()

        for chunk in chunks:
            text = f"{chunk.get('file_path', '')} {chunk.get('symbol_name', '')} {chunk.get('content', '')}"
            tokens = tokenize_code(text)
            self.doc_lens.append(len(tokens))
            tf = Counter(tokens)
            self.doc_term_freqs.append(tf)
            for term in tf.keys():
                self.doc_freqs[term] += 1

        self.avg_doc_len = sum(self.doc_lens) / max(1, self.corpus_size)

    def score(self, query: str) -> List[float]:
        query_tokens = tokenize_code(query)
        scores = [0.0] * self.corpus_size

        for term in query_tokens:
            df = self.doc_freqs.get(term, 0)
            if df == 0:
                continue
            # IDF computation with smoothing
            idf = math.log((self.corpus_size - df + 0.5) / (df + 0.5) + 1.0)
            for idx, tf_dict in enumerate(self.doc_term_freqs):
                freq = tf_dict.get(term, 0)
                if freq == 0:
                    continue
                doc_len = self.doc_lens[idx]
                numerator = freq * (self.k1 + 1)
                denominator = freq + self.k1 * (1 - self.b + self.b * (doc_len / max(1, self.avg_doc_len)))
                
                # Bonus if term matches in file_path
                file_path_bonus = 1.3 if term in self.chunks[idx].get("file_path", "").lower() else 1.0
                scores[idx] += idf * (numerator / denominator) * file_path_bonus

        # Normalize lexical scores to [0.0, 1.0]
        max_score = max(scores) if scores and max(scores) > 0 else 1.0
        return [s / max_score for s in scores]

class HybridRetriever:
    def __init__(
        self,
        vector_store: Optional[PersistentVectorStore] = None,
        alpha: float = settings.HYBRID_ALPHA
    ):
        self.vector_store = vector_store or PersistentVectorStore.get_instance()
        self.embedding_provider = get_embedding_provider()
        self.alpha = alpha

    def retrieve(
        self,
        repo_id: str,
        query: str,
        top_k: int = 6,
        file_filter: Optional[str] = None
    ) -> List[RetrievedChunk]:
        """Performs hybrid retrieval combining dense vector similarity with lexical BM25 matching."""
        repo_data = self.vector_store.get_repository_data(repo_id)
        if not repo_data or "chunks" not in repo_data or len(repo_data["chunks"]) == 0:
            return []

        all_chunks = repo_data["chunks"]

        # 1. Lexical search scores
        bm25 = LexicalBM25Searcher(all_chunks)
        lexical_scores = bm25.score(query)

        # 2. Dense semantic search
        query_vector = self.embedding_provider.embed_query(query)
        dense_results = self.vector_store.search_dense(
            repo_id=repo_id,
            query_vector=query_vector,
            top_k=len(all_chunks),
            file_filter=file_filter
        )
        dense_map = {chunk["chunk_id"]: score for chunk, score in dense_results}

        # 3. Combine scores
        combined_chunks: List[RetrievedChunk] = []
        for idx, chunk in enumerate(all_chunks):
            if file_filter and file_filter not in chunk.get("file_path", ""):
                continue

            chunk_id = chunk["chunk_id"]
            dense_score = dense_map.get(chunk_id, 0.0)
            lex_score = lexical_scores[idx]

            # Weighted linear fusion
            combined_score = (self.alpha * dense_score) + ((1.0 - self.alpha) * lex_score)

            combined_chunks.append(
                RetrievedChunk(
                    chunk_id=chunk_id,
                    repo_id=repo_id,
                    file_path=chunk["file_path"],
                    language=chunk.get("language", "text"),
                    start_line=chunk["start_line"],
                    end_line=chunk["end_line"],
                    content=chunk["content"],
                    dense_score=round(dense_score, 4),
                    lexical_score=round(lex_score, 4),
                    combined_score=round(combined_score, 4)
                )
            )

        # Sort by combined score descending
        combined_chunks.sort(key=lambda c: c.combined_score, reverse=True)
        return combined_chunks[:top_k]
