import client from "prom-client";

export const register = new client.Registry();

client.collectDefaultMetrics({ register, prefix: "repopilot_backend_" });

export const httpRequestsTotal = new client.Counter({
  name: "repopilot_backend_http_requests_total",
  help: "Total HTTP requests processed by the backend",
  labelNames: ["method", "route", "status_code"] as const,
  registers: [register],
});

export const httpRequestDurationSeconds = new client.Histogram({
  name: "repopilot_backend_http_request_duration_seconds",
  help: "HTTP request latency in seconds",
  labelNames: ["method", "route"] as const,
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 15],
  registers: [register],
});

export const authEventsTotal = new client.Counter({
  name: "repopilot_backend_auth_events_total",
  help: "Authentication lifecycle events (login, register, refresh, reuse_detected, logout, failed)",
  labelNames: ["event"] as const,
  registers: [register],
});

export const rateLimitHitsTotal = new client.Counter({
  name: "repopilot_backend_rate_limit_hits_total",
  help: "Total requests rejected by rate limiting",
  labelNames: ["scope"] as const,
  registers: [register],
});

export const ingestionJobsTotal = new client.Counter({
  name: "repopilot_backend_ingestion_jobs_total",
  help: "Repository ingestion jobs processed",
  labelNames: ["status"] as const,
  registers: [register],
});

export const ingestionQueueDepth = new client.Gauge({
  name: "repopilot_backend_ingestion_queue_depth",
  help: "Current number of jobs waiting/active in the ingestion queue",
  labelNames: ["state"] as const,
  registers: [register],
});
