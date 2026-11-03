"""Evaluation Benchmark Runner to assess retrieval quality (Recall@K, MRR)."""
import os
import json
import time
from typing import Dict, Any, List
from app.models.schemas import EvaluationRunResponse, EvalQuestionResult
from app.retrieval.hybrid import HybridRetriever

class BenchmarkRunner:
    def __init__(self, retriever: HybridRetriever = None):
        self.retriever = retriever or HybridRetriever()

    def run_benchmark(self, repo_id: str, benchmark_path: str = None) -> EvaluationRunResponse:
        """Runs the evaluation benchmark against the indexed repository."""
        start_time = time.time()

        if not benchmark_path:
            # Default to sample-data/eval-benchmark.json
            base = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
            benchmark_path = os.path.join(base, "sample-data", "eval-benchmark.json")

        if not os.path.exists(benchmark_path):
            # Fallback path relative to workspace
            benchmark_path = os.path.abspath(
                os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "sample-data", "eval-benchmark.json")
            )

        with open(benchmark_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        questions = data.get("dataset", [])
        total = len(questions)
        hits = 0
        reciprocal_ranks = []
        results: List[EvalQuestionResult] = []

        for item in questions:
            q_id = item["id"]
            question = item["question"]
            target_file = item["target_file"]
            target_function = item.get("target_function", "")
            expected_keywords = item.get("expected_keywords", [])

            chunks = self.retriever.retrieve(repo_id=repo_id, query=question, top_k=5)

            # Check if target file or function was retrieved
            found_rank = 0
            retrieved_top_file = chunks[0].file_path if chunks else None
            keywords_matched = []

            for rank_idx, chunk in enumerate(chunks, 1):
                if target_file in chunk.file_path or chunk.file_path.endswith(target_file):
                    found_rank = rank_idx
                    # Check keyword coverage
                    for kw in expected_keywords:
                        if kw.lower() in chunk.content.lower():
                            keywords_matched.append(kw)
                    break

            is_hit = found_rank > 0
            if is_hit:
                hits += 1
                rr = 1.0 / found_rank
            else:
                rr = 0.0

            reciprocal_ranks.append(rr)

            score = round((0.6 * rr) + (0.4 * (len(keywords_matched) / max(1, len(expected_keywords)))), 4)

            results.append(
                EvalQuestionResult(
                    question_id=q_id,
                    question=question,
                    target_file=target_file,
                    target_function=target_function,
                    retrieved_top_file=retrieved_top_file,
                    is_hit=is_hit,
                    reciprocal_rank=round(rr, 4),
                    keywords_matched=list(set(keywords_matched)),
                    score=score
                )
            )

        mrr = round(sum(reciprocal_ranks) / max(1, total), 4)
        recall = round(hits / max(1, total), 4)
        duration = round((time.time() - start_time) * 1000, 2)

        return EvaluationRunResponse(
            benchmark_name=data.get("benchmark_name", "RepoPilot-Benchmark"),
            total_questions=total,
            hits=hits,
            recall_at_k=recall,
            mean_reciprocal_rank=mrr,
            results=results,
            duration_ms=duration
        )
