"""Integration tests for FastAPI endpoints."""
import os
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)
AUTH_HEADERS = {"X-Internal-API-Key": os.environ["AI_SERVICE_API_KEY"]}


def test_health_endpoint():
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "HEALTHY"
    assert "version" in data
    assert "active_embedding_provider" in data
    assert data["vector_store"]["backend"] == "local_json"


def test_ingest_and_query_flow():
    # 1. Ingest sample payload (authenticated)
    ingest_payload = {
        "repo_id": "api_test_repo",
        "repo_name": "test/api-repo",
        "branch": "main",
        "commit_sha": "abc1234",
        "files": [
            {
                "file_path": "src/math.py",
                "content": "def calculate_discount(price, discount_rate):\n    '''Calculate discounted price.'''\n    return price * (1 - discount_rate)\n",
                "language": "python"
            }
        ]
    }
    ingest_resp = client.post("/api/ingest", json=ingest_payload, headers=AUTH_HEADERS)
    assert ingest_resp.status_code == 200
    ingest_data = ingest_resp.json()
    assert ingest_data["status"] == "SUCCESS"
    assert ingest_data["stats"]["total_chunks"] >= 1

    # 2. Search endpoint
    search_payload = {
        "repo_id": "api_test_repo",
        "query": "calculate_discount"
    }
    search_resp = client.post("/api/query/search", json=search_payload, headers=AUTH_HEADERS)
    assert search_resp.status_code == 200
    search_data = search_resp.json()
    assert search_data["total_results"] >= 1
    assert search_data["chunks"][0]["file_path"] == "src/math.py"

    # 3. RAG endpoint
    rag_payload = {
        "repo_id": "api_test_repo",
        "query": "How is discount calculated?"
    }
    rag_resp = client.post("/api/query/rag", json=rag_payload, headers=AUTH_HEADERS)
    assert rag_resp.status_code == 200
    rag_data = rag_resp.json()
    assert "answer" in rag_data
    assert len(rag_data["citations"]) >= 1
    assert rag_data["citations"][0]["file_path"] == "src/math.py"

    # 4. Clean up test repository
    del_resp = client.delete("/api/ingest/api_test_repo", headers=AUTH_HEADERS)
    assert del_resp.status_code == 200
