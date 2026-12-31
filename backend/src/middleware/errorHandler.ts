import { Response, NextFunction } from "express";
import { AuthRequest } from "./authGuard";
import { logger } from "../utils/logger";
import { config } from "../config/env";

export interface AppError extends Error {
  statusCode?: number;
  code?: string;
}

export const errorHandler = (
  err: AppError,
  req: AuthRequest,
  res: Response,
  _next: NextFunction
): void => {
  const statusCode = err.statusCode || 500;
  const code = err.code || "INTERNAL_SERVER_ERROR";
  const message =
    statusCode >= 500 && config.isProduction
      ? "An unexpected server error occurred."
      : err.message || "An unexpected server error occurred.";

  logger.error(
    {
      err,
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      code,
      statusCode,
      userId: req.user?.id,
    },
    "Unhandled application error"
  );

  res.status(statusCode).json({
    success: false,
    error: {
      message,
      code,
      requestId: req.requestId,
      path: req.originalUrl,
      timestamp: new Date().toISOString(),
    },
  });
};
