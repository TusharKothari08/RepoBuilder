import { Request, Response, NextFunction } from "express";

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

const ipHits = new Map<string, RateLimitRecord>();

export const rateLimiter = (maxRequests: number = 60, windowMs: number = 60000) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || "unknown_client";
    const now = Date.now();

    const record = ipHits.get(ip);
    if (!record || now > record.resetTime) {
      ipHits.set(ip, { count: 1, resetTime: now + windowMs });
      return next();
    }

    record.count++;
    if (record.count > maxRequests) {
      res.status(429).json({
        success: false,
        error: {
          message: "Too many requests. Please slow down and try again later.",
          code: "RATE_LIMIT_EXCEEDED",
        },
      });
      return;
    }

    next();
  };
};
