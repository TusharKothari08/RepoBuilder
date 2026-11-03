import { Request, Response, NextFunction } from "express";

export interface AppError extends Error {
  statusCode?: number;
  code?: string;
}

export const errorHandler = (
  err: AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const statusCode = err.statusCode || 500;
  const code = err.code || "INTERNAL_SERVER_ERROR";
  const message = err.message || "An unexpected server error occurred.";

  console.error(`[Error] ${req.method} ${req.url} - ${code} (${statusCode}):`, err);

  res.status(statusCode).json({
    success: false,
    error: {
      message,
      code,
      path: req.originalUrl,
      timestamp: new Date().toISOString(),
    },
  });
};
