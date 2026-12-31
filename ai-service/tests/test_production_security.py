"""Production hardening tests: service auth, HMAC signing, config guards, metrics, and cycle detection."""
import hashlib
import hmac
import json
import os
import time
import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings, settings
from app.main import app

client = TestClient(app)
API_KEY = os.environ["AI_SERVICE_API_KEY"]
AUTH_HEADERS = {"X-Internal-API-Key": API_KEY}


def test_unauthenticated_requests_are_rejected():
    for method, url, body in [
        ("POST", "/api/ingest", {"repo_id": "x", "repo_name": "x", "files": []}),
        ("POST", "/api/query/search", {"repo_id": "x", "query": "test"}),
        ("POST", "/api/query/rag", {"repo_id": "x", "query": "test"}),
        ("POST", "/api/investigate", {"repo_id": "x", "log_content": "error"}),
        ("GET", "/api/architecture/x", None),
        ("GET", "/api/security/scan/x", None),
        ("POST", "/api/impact/analyze", {"repo_id": "x"}),
        ("POST", "/api/evaluation/run/x", {}),
        ("GET", "/api/health/repositories", None),
    ]:
        resp = client.request(method, url, json=body)
        assert resp.status_code == 401, f"Expected 401 for {method} {url}, got {resp.status_code}"


def test_invalid_api_key_is_forbidden():
    resp = client.get("/api/health/repositories", headers={"X-Internal-API-Key": "wrong-key"})
    assert resp.status_code == 403


def test_valid_api_key_and_request_id_propagation():
    resp = client.get(
        "/api/health/repositories",
        headers={**AUTH_HEADERS, "X-Request-Id": "req-trace-123"},
    )
    assert resp.status_code == 200
    assert resp.headers.get("X-Request-Id") == "req-trace-123"


def test_hmac_signature_verification(monkeypatch):
    monkeypatch.setattr(settings, "AI_SERVICE_HMAC_ENABLED", True)
    payload = {"repo_id": "missing_repo", "query": "hello"}
    body_bytes = json.dumps(payload).encode("utf-8")
    ts = str(int(time.time()))
    body_hash = hashlib.sha256(body_bytes).hexdigest()
    canonical = f"{ts}.POST./api/query/search.{body_hash}".encode("utf-8")
    sig = hmac.new(API_KEY.encode("utf-8"), canonical, hashlib.sha256).hexdigest()

    # Missing HMAC headers -> 401
    r_missing = client.post("/api/query/search", content=body_bytes, headers={**AUTH_HEADERS, "Content-Type": "application/json"})
    assert r_missing.status_code == 401

    # Expired timestamp -> 403
    old_ts = str(int(time.time()) - 9999)
    old_sig = hmac.new(API_KEY.encode("utf-8"), f"{old_ts}.POST./api/query/search.{body_hash}".encode("utf-8"), hashlib.sha256).hexdigest()
    r_old = client.post(
        "/api/query/search",
        content=body_bytes,
        headers={**AUTH_HEADERS, "Content-Type": "application/json", "X-Service-Timestamp": old_ts, "X-Service-Signature": old_sig},
    )
    assert r_old.status_code == 403

    # Valid HMAC signature -> 200
    r_ok = client.post(
        "/api/query/search",
        content=body_bytes,
        headers={**AUTH_HEADERS, "Content-Type": "application/json", "X-Service-Timestamp": ts, "X-Service-Signature": sig},
    )
    assert r_ok.status_code == 200


def test_production_config_rejects_mocks_and_weak_keys():
    weak = Settings(
        ENVIRONMENT="production",
        AI_SERVICE_API_KEY="short",
        ALLOW_MOCK_PROVIDERS=False,
        EMBEDDING_PROVIDER="openai",
        LLM_PROVIDER="openai",
        VECTOR_STORE_BACKEND="qdrant",
    )
    with pytest.raises(RuntimeError, match="AI_SERVICE_API_KEY"):
        weak.validate_production_config()

    mock_emb = Settings(
        ENVIRONMENT="production",
        AI_SERVICE_API_KEY="a" * 40,
        ALLOW_MOCK_PROVIDERS=False,
        EMBEDDING_PROVIDER="deterministic_mock",
        LLM_PROVIDER="openai",
        VECTOR_STORE_BACKEND="qdrant",
    )
    with pytest.raises(RuntimeError, match="EMBEDDING_PROVIDER"):
        mock_emb.validate_production_config()

    local_store = Settings(
        ENVIRONMENT="production",
        AI_SERVICE_API_KEY="a" * 40,
        ALLOW_MOCK_PROVIDERS=False,
        EMBEDDING_PROVIDER="openai",
        LLM_PROVIDER="openai",
        VECTOR_STORE_BACKEND="local",
    )
    with pytest.raises(RuntimeError, match="VECTOR_STORE_BACKEND"):
        local_store.validate_production_config()


def test_circular_dependency_detection():
    repo_id = "test_cycle_repo"
    client.post(
        "/api/ingest",
        json={
            "repo_id": repo_id,
            "repo_name": "org/cycle",
            "files": [
                {"file_path": "src/alpha.py", "content": "from src.beta import b_fn\ndef a_fn(): return b_fn()\n"},
                {"file_path": "src/beta.py", "content": "from src.alpha import a_fn\ndef b_fn(): return a_fn()\n"},
            ],
        },
        headers=AUTH_HEADERS,
    )
    resp = client.get(f"/api/architecture/{repo_id}", headers=AUTH_HEADERS)
    assert resp.status_code == 200
    assert resp.json()["circular_dependencies"] >= 2
    client.delete(f"/api/ingest/{repo_id}", headers=AUTH_HEADERS)


def test_prometheus_metrics_endpoint():
    resp = client.get("/metrics")
    assert resp.status_code == 200
    assert "repopilot_ai_http_requests_total" in resp.text
