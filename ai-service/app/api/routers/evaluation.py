"""Evaluation API Router."""
from fastapi import APIRouter
from app.models.schemas import EvaluationRunResponse
from app.evaluation.benchmark_runner import BenchmarkRunner

router = APIRouter(prefix="/api/evaluation", tags=["Evaluation"])

@router.post("/run/{repo_id:path}", response_model=EvaluationRunResponse)
def run_evaluation(repo_id: str):
    """Executes the standard benchmark test suite against an indexed repository."""
    runner = BenchmarkRunner()
    return runner.run_benchmark(repo_id=repo_id)
