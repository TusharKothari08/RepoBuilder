"""Prometheus metrics for RepoPilot AI Service."""
from prometheus_client import Counter, Histogram, Gauge, generate_latest, CONTENT_TYPE_LATEST

HTTP_REQUESTS_TOTAL = Counter(
    "repopilot_ai_http_requests_total",
    "Total HTTP requests handled by the AI service",
    ["method", "path", "status_code"],
)

HTTP_REQUEST_DURATION_SECONDS = Histogram(
    "repopilot_ai_http_request_duration_seconds",
    "HTTP request latency in seconds",
    ["method", "path"],
    buckets=(0.01, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0, 15.0, 30.0),
)

INGEST_CHUNKS_TOTAL = Counter(
    "repopilot_ai_ingest_chunks_total",
    "Total code chunks ingested into the vector store",
)

PROVIDER_CALLS_TOTAL = Counter(
    "repopilot_ai_provider_calls_total",
    "External or local AI provider calls",
    ["kind", "provider", "status"],
)

PROVIDER_LATENCY_SECONDS = Histogram(
    "repopilot_ai_provider_latency_seconds",
    "AI provider call latency in seconds",
    ["kind", "provider"],
    buckets=(0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0, 15.0, 45.0),
)

INDEXED_REPOS_GAUGE = Gauge(
    "repopilot_ai_indexed_repositories",
    "Number of indexed repositories in the vector store",
)


def render_metrics():
    return generate_latest(), CONTENT_TYPE_LATEST
