import { Response, NextFunction } from "express";
import { getRedisClient } from "../config/redis";
import { config } from "../config/env";
import { AuthRequest } from "./authGuard";
import { rateLimitHitsTotal } from "../utils/metrics";
import { logger } from "../utils/logger";

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

export interface RateLimitOptions {
  maxRequests: number;
  windowMs: number;
  scope: string;
  keyStrategy?: "ip" | "user_or_ip";
}

const memoryBuckets = new Map<string, RateLimitRecord>();
const MAX_MEMORY_KEYS = 50_000;

// Periodic eviction to prevent unbounded memory growth in local/test fallback mode
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, rec] of memoryBuckets.entries()) {
    if (now > rec.resetTime) {
      memoryBuckets.delete(key);
    }
  }
}, 60_000);
cleanupTimer.unref();

async function incrementRedisWindow(
  key: string,
  windowMs: number
): Promise<{ count: number; ttlMs: number } | null> {
  try {
    const client = getRedisClient();
    if (client.status !== "ready") return null;

    const multi = client.multi();
    multi.incr(key);
    multi.pttl(key);
    const results = await multi.exec();
    if (!results) return null;

    const count = Number(results[0]?.[1] ?? 0);
    let ttlMs = Number(results[1]?.[1] ?? -1);
    if (ttlMs < 0) {
      await client.pexpire(key, windowMs);
      ttlMs = windowMs;
    }
    return { count, ttlMs };
  } catch (err: any) {
    logger.warn({ err: err.message }, "Redis rate limit check failed; using bounded memory store");
    return null;
  }
}

function incrementMemoryWindow(key: string, windowMs: number): { count: number; ttlMs: number } {
  const now = Date.now();
  const existing = memoryBuckets.get(key);
  if (!existing || now > existing.resetTime) {
    if (memoryBuckets.size >= MAX_MEMORY_KEYS) {
      const oldestKey = memoryBuckets.keys().next().value;
      if (oldestKey) memoryBuckets.delete(oldestKey);
    }
    memoryBuckets.set(key, { count: 1, resetTime: now + windowMs });
    return { count: 1, ttlMs: windowMs };
  }
  existing.count += 1;
  return { count: existing.count, ttlMs: Math.max(0, existing.resetTime - now) };
}

export const createRateLimiter = (opts: RateLimitOptions) => {
  const { maxRequests, windowMs, scope, keyStrategy = "user_or_ip" } = opts;

  return async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
    const ip = req.ip || req.socket.remoteAddress || "unknown_client";
    const subject =
      keyStrategy === "user_or_ip" && req.user?.id ? `user:${req.user.id}` : `ip:${ip}`;
    const bucketKey = `rl:${scope}:${subject}`;

    let result: { count: number; ttlMs: number } | null = null;
    if (config.nodeEnv !== "test") {
      result = await incrementRedisWindow(bucketKey, windowMs);
    }
    if (!result) {
      result = incrementMemoryWindow(bucketKey, windowMs);
    }

    const remaining = Math.max(0, maxRequests - result.count);
    const resetSec = Math.ceil(result.ttlMs / 1000);

    res.setHeader("RateLimit-Limit", String(maxRequests));
    res.setHeader("RateLimit-Remaining", String(remaining));
    res.setHeader("RateLimit-Reset", String(resetSec));

    if (result.count > maxRequests) {
      rateLimitHitsTotal.labels(scope).inc();
      res.setHeader("Retry-After", String(resetSec));
      res.status(429).json({
        success: false,
        error: {
          message: "Too many requests. Please slow down and try again later.",
          code: "RATE_LIMIT_EXCEEDED",
          retryAfterSeconds: resetSec,
        },
      });
      return;
    }

    next();
  };
};

// Backwards-compatible helper signature
export const rateLimiter = (maxRequests: number = 60, windowMs: number = 60000, scope = "api") =>
  createRateLimiter({ maxRequests, windowMs, scope, keyStrategy: "user_or_ip" });
