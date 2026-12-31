import express from "express";
import cors from "cors";
import helmet from "helmet";
import fs from "fs";
import crypto from "crypto";
import { config } from "./config/env";
import { connectDatabase, disconnectDatabase } from "./config/database";
import { closeRedis } from "./config/redis";
import { closeIngestionQueue, refreshQueueMetrics } from "./queues/ingestionQueue";
import { startIngestionWorker } from "./workers/ingestionWorker";
import { errorHandler } from "./middleware/errorHandler";
import { requestContextMiddleware } from "./middleware/requestContext";
import { createRateLimiter } from "./middleware/rateLimiter";
import { register as metricsRegister } from "./utils/metrics";
import { logger } from "./utils/logger";

import authRoutes from "./routes/authRoutes";
import repoRoutes from "./routes/repoRoutes";
import chatRoutes from "./routes/chatRoutes";
import investigationRoutes from "./routes/investigationRoutes";
import healthRoutes from "./routes/healthRoutes";

export const app = express();

// Trust reverse proxy headers (Nginx / Load Balancer)
if (config.trustProxy === "true") {
  app.set("trust proxy", true);
} else if (config.trustProxy !== "false" && !Number.isNaN(Number(config.trustProxy))) {
  app.set("trust proxy", Number(config.trustProxy));
}

// Ensure upload directories exist
if (!fs.existsSync(config.uploadDir)) {
  fs.mkdirSync(config.uploadDir, { recursive: true });
}

// Security Headers
app.use(helmet());

// Strict CORS configuration (no wildcard origin with credentials)
const allowedOrigins = config.corsOrigin
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      callback(new Error(`Origin '${origin}' is not permitted by CORS policy.`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
    exposedHeaders: ["X-Request-Id", "RateLimit-Limit", "RateLimit-Remaining", "RateLimit-Reset"],
  })
);

// Request ID, structured access logging & latency metrics
app.use(requestContextMiddleware);

// Body parsers with explicit limits
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Prometheus metrics endpoint (optionally guarded by METRICS_TOKEN)
app.get("/metrics", async (req, res) => {
  if (config.metricsToken) {
    const auth = req.headers.authorization || "";
    const provided = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    const expectedBuf = Buffer.from(config.metricsToken);
    const providedBuf = Buffer.from(provided);
    if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
      res.status(401).json({ success: false, error: { message: "Unauthorized", code: "METRICS_AUTH_REQUIRED" } });
      return;
    }
  }
  await refreshQueueMetrics();
  res.setHeader("Content-Type", metricsRegister.contentType);
  res.status(200).send(await metricsRegister.metrics());
});

// Unauthenticated health probe
app.use("/api/health", healthRoutes);

// Global API rate limiter across all /api routes
app.use(
  "/api",
  createRateLimiter({
    maxRequests: config.rateLimitGlobalMax,
    windowMs: config.rateLimitWindowMs,
    scope: "global_api",
    keyStrategy: "user_or_ip",
  })
);

// Mount API Routes
app.use("/api/auth", authRoutes);
app.use("/api/repositories", repoRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/investigations", investigationRoutes);

// Root route
app.get("/", (_req, res) => {
  res.status(200).json({
    name: "RepoPilot AI API",
    version: "2.0.0",
    health: "/api/health",
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: { message: `Route ${req.method} ${req.originalUrl} not found.`, code: "NOT_FOUND" },
  });
});

// Centralized Error Handler
app.use(errorHandler);

// Start server if not running in test suite
if (process.env.NODE_ENV !== "test") {
  connectDatabase()
    .then(() => {
      const worker = config.embeddedWorker ? startIngestionWorker() : null;
      const server = app.listen(config.port, () => {
        logger.info({ port: config.port, embeddedWorker: config.embeddedWorker }, "RepoPilot backend listening");
      });

      const shutdown = async (signal: string) => {
        logger.info({ signal }, "Graceful shutdown initiated");
        server.close(async () => {
          if (worker) await worker.close();
          await closeIngestionQueue();
          await closeRedis();
          await disconnectDatabase();
          process.exit(0);
        });
        setTimeout(() => process.exit(1), 10_000).unref();
      };

      process.on("SIGTERM", () => shutdown("SIGTERM"));
      process.on("SIGINT", () => shutdown("SIGINT"));
    })
    .catch((err) => {
      logger.fatal({ err: err.message }, "Fatal startup failure");
      process.exit(1);
    });
}
