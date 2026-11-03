"""Log Investigation API Router."""
from fastapi import APIRouter, HTTPException
from app.models.schemas import LogAnalysisRequest, LogAnalysisResponse
from app.investigation.log_analyzer import LogAnalyzer

router = APIRouter(prefix="/api/investigate", tags=["Log Investigation"])

@router.post("", response_model=LogAnalysisResponse)
def investigate_log(req: LogAnalysisRequest):
    """
    Analyzes application logs, extracts stack traces, correlates with indexed repository,
    and returns a structured 6-section root-cause investigation report.
    """
    if not req.log_content or not req.log_content.strip():
        raise HTTPException(status_code=400, detail="Log content cannot be empty")

    analyzer = LogAnalyzer()
    report = analyzer.investigate(
        repo_id=req.repo_id,
        log_content=req.log_content,
        context_note=req.context_note
    )
    return report
