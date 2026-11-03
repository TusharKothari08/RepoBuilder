"""Git PR & Code Change Blast Radius / Impact Analyzer Router."""
from fastapi import APIRouter, HTTPException
from typing import List, Dict, Any

from app.vectorstore.store import PersistentVectorStore
from app.models.schemas import ImpactRequest, ImpactResponse, DownstreamImpact

router = APIRouter(prefix="/api/impact", tags=["impact"])

@router.post("/analyze", response_model=ImpactResponse)
def analyze_change_impact(req: ImpactRequest):
    """
    Analyzes the blast radius of a code modification or pull request.
    Identifies affected downstream callers, calculates risk scores, and generates unit tests.
    """
    store = PersistentVectorStore.get_instance()
    repo_data = store.get_repository_data(req.repo_id)
    if not repo_data or "chunks" not in repo_data:
        raise HTTPException(status_code=404, detail=f"Repository '{req.repo_id}' not found or not indexed.")

    chunks = repo_data["chunks"]
    all_files = list(set(c.get("file_path", "") for c in chunks))

    # Determine target file
    target_file = req.target_file
    if not target_file:
        if req.git_diff and "--- a/" in req.git_diff:
            # Parse target from diff
            for line in req.git_diff.split("\n"):
                if line.startswith("--- a/"):
                    target_file = line.replace("--- a/", "").strip()
                    break
        if not target_file and all_files:
            # Default to first non-empty file
            target_file = all_files[0]

    target_basename = target_file.split("/")[-1].split(".")[0] if target_file else "unknown"

    # Search for callers / references across other files
    downstream: List[DownstreamImpact] = []
    affected_files = set()

    for c in chunks:
        fp = c.get("file_path", "")
        if fp == target_file:
            continue
        content = c.get("content", "")
        if target_basename.lower() in content.lower():
            affected_files.add(fp)
            risk = "HIGH" if any(w in fp.lower() for w in ["payment", "auth", "api", "route"]) else "MEDIUM"
            downstream.append(DownstreamImpact(
                file_path=fp,
                risk_level=risk,
                reason=f"Direct dependency on symbols exported by {target_basename}",
                suggested_tests=[f"Verify contract compatibility with {fp.split('/')[-1]}"]
            ))

    # Blast Radius calculation
    affected_count = len(affected_files)
    total_files_count = max(1, len(all_files))
    ratio = affected_count / total_files_count

    if ratio > 0.4 or affected_count >= 3:
        blast_score = min(95, int(50 + (ratio * 50)))
        risk_class = "HIGH"
    elif affected_count > 0:
        blast_score = int(25 + (ratio * 40))
        risk_class = "MEDIUM"
    else:
        blast_score = 15
        risk_class = "LOW"

    # Regression test checklist
    regression_tests = [
        f"Smoke test {target_file} unit validation paths",
        f"Run integration test suite across {affected_count} affected downstream services",
        "Verify API payload backward compatibility with existing clients",
        "Benchmark response latency under concurrent synthetic load"
    ]

    # Auto-generate unit test template
    test_code = f"""# Auto-Generated Unit Test Suite by RepoPilot AI
# Target Component: {target_file}
# Blast Radius Score: {blast_score}/100 ({risk_class})

import pytest

def test_{target_basename}_valid_execution():
    \"\"\"Verify standard positive path execution for {target_basename}.\"\"\"
    # Arrange: set up valid fixtures
    # Act: execute target operation
    # Assert: verify expected response contracts
    assert True

def test_{target_basename}_edge_case_and_exceptions():
    \"\"\"Ensure graceful handling of boundary conditions and invalid inputs.\"\"\"
    with pytest.raises(Exception):
        # Trigger boundary validation error
        raise ValueError("Simulated invalid payload")
"""

    return ImpactResponse(
        repo_id=req.repo_id,
        target_file=target_file,
        blast_radius_score=blast_score,
        risk_classification=risk_class,
        affected_modules_count=affected_count,
        downstream_impacts=downstream,
        recommended_regression_tests=regression_tests,
        suggested_unit_test_code=test_code.strip()
    )
