"""Automated Tests for Architecture, Security Audit, and Blast Radius Analyzers."""
import os
import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)
AUTH_HEADERS = {"X-Internal-API-Key": os.environ["AI_SERVICE_API_KEY"]}


def test_security_audit_and_architecture_flow():
    # 1. Ingest mini codebase
    ingest_payload = {
        "repo_id": "test_adv_repo",
        "repo_name": "org/test-adv",
        "files": [
            {
                "file_path": "src/auth.py",
                "content": "API_KEY = 'super_secret_key_12345'\ndef login():\n    return True\n"
            },
            {
                "file_path": "src/payment.py",
                "content": "from src.auth import login\ndef charge(user_id):\n    query = f'SELECT * FROM users WHERE id={user_id}'\n    cursor.execute(query)\n"
            }
        ]
    }
    resp = client.post("/api/ingest", json=ingest_payload, headers=AUTH_HEADERS)
    assert resp.status_code == 200

    # 2. Test Architecture endpoint
    arch_resp = client.get("/api/architecture/test_adv_repo", headers=AUTH_HEADERS)
    assert arch_resp.status_code == 200
    arch_data = arch_resp.json()
    assert arch_data["total_modules"] >= 2
    assert "nodes" in arch_data
    assert "edges" in arch_data
    assert arch_data["modularity_score"] > 0

    # 3. Test Security Audit endpoint
    sec_resp = client.get("/api/security/scan/test_adv_repo", headers=AUTH_HEADERS)
    assert sec_resp.status_code == 200
    sec_data = sec_resp.json()
    assert sec_data["total_scanned_files"] >= 2
    assert len(sec_data["findings"]) >= 1
    first_finding = sec_data["findings"][0]
    assert "recommended_patch" in first_finding
    assert "--- a/" in first_finding["recommended_patch"]

    # 4. Test Blast Radius Impact endpoint
    impact_resp = client.post(
        "/api/impact/analyze",
        json={"repo_id": "test_adv_repo", "target_file": "src/auth.py"},
        headers=AUTH_HEADERS,
    )
    assert impact_resp.status_code == 200
    impact_data = impact_resp.json()
    assert impact_data["blast_radius_score"] > 0
    assert "suggested_unit_test_code" in impact_data
    assert "def test_auth_" in impact_data["suggested_unit_test_code"]

    # Clean up
    client.delete("/api/ingest/test_adv_repo", headers=AUTH_HEADERS)
