import crypto from "crypto";
import { Response, NextFunction } from "express";
import { AuthRequest } from "./authGuard";
import { logger } from "../utils/logger";
import { httpRequestsTotal, httpRequestDurationSeconds } from "../utils/metrics";

export const requestContextMiddleware = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const incomingId = req.headers["x-request-id"];
  const requestId = typeof incomingId === "string" && incomingId.trim() ? incomingId.trim() : crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);

  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const durationSec = Number(process.hrtime.bigint() - start) / 1e9;
    const routePath = req.route?.path ? `${req.baseUrl}${req.route.path}` : req.path;

    if (req.path !== "/metrics") {
      httpRequestsTotal.labels(req.method, routePath, String(res.statusCode)).inc();
      httpRequestDurationSeconds.labels(req.method, routePath).observe(durationSec);
      logger.info(
        {
          requestId,
          method: req.method,
          path: req.originalUrl,
          statusCode: res.statusCode,
          durationMs: Math.round(durationSec * 1000 * 100) / 100,
          userId: req.user?.id,
          ip: req.ip,
        },
        "HTTP request completed"
      );
    }
  });

  next();
};
