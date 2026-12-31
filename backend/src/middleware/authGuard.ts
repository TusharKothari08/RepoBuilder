import { Request, Response, NextFunction } from "express";
import { TokenService } from "../services/tokenService";
import { authEventsTotal } from "../utils/metrics";

export interface AuthenticatedUser {
  id: string;
  username: string;
  email: string;
  role: string;
  jti?: string;
  exp?: number;
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
  requestId?: string;
}

export const authGuard = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      success: false,
      error: { message: "Access denied. No authentication token provided.", code: "AUTH_REQUIRED" },
    });
    return;
  }

  const token = authHeader.slice(7).trim();

  try {
    const decoded = TokenService.verifyAccessToken(token) as AuthenticatedUser & { exp?: number };

    // Check revocation blocklist (e.g. after explicit logout)
    if (decoded.jti) {
      const revoked = await TokenService.isAccessTokenRevoked(decoded.jti);
      if (revoked) {
        authEventsTotal.labels("revoked_access_blocked").inc();
        res.status(401).json({
          success: false,
          error: { message: "Token has been revoked. Please sign in again.", code: "AUTH_TOKEN_REVOKED" },
        });
        return;
      }
    }

    req.user = decoded;
    next();
  } catch (err: any) {
    authEventsTotal.labels("failed").inc();
    const isExpired = err?.name === "TokenExpiredError";
    res.status(401).json({
      success: false,
      error: {
        message: isExpired ? "Access token expired." : "Invalid or expired token.",
        code: isExpired ? "AUTH_TOKEN_EXPIRED" : "AUTH_INVALID_TOKEN",
      },
    });
  }
};
