import crypto from "crypto";
import jwt, { SignOptions } from "jsonwebtoken";
import { config } from "../config/env";
import { RefreshToken } from "../models/RefreshToken";
import { RevokedAccessToken } from "../models/RevokedAccessToken";

export interface TokenPayload {
  id: string;
  username: string;
  email: string;
  role: string;
  jti: string;
  type: "access" | "refresh";
  familyId?: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

function parseExpiryToMs(expiresIn: string): number {
  const match = expiresIn.match(/^(\d+)([smhd])$/);
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const value = parseInt(match[1], 10);
  const unit = match[2];
  if (unit === "s") return value * 1000;
  if (unit === "m") return value * 60 * 1000;
  if (unit === "h") return value * 60 * 60 * 1000;
  return value * 24 * 60 * 60 * 1000;
}

export class TokenService {
  static signAccessToken(user: { id: string; username: string; email: string; role: string }): {
    token: string;
    jti: string;
  } {
    const jti = crypto.randomUUID();
    const payload: TokenPayload = {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      jti,
      type: "access",
    };
    const token = jwt.sign(payload, config.jwtSecret, {
      expiresIn: config.jwtAccessExpiresIn as SignOptions["expiresIn"],
      issuer: "repopilot-ai",
      audience: "repopilot-api",
    });
    return { token, jti };
  }

  static async issueTokenPair(
    user: { id: string; username: string; email: string; role: string },
    meta?: { ip?: string; userAgent?: string; familyId?: string }
  ): Promise<TokenPair & { refreshJti: string; familyId: string }> {
    const { token: accessToken } = this.signAccessToken(user);
    const refreshJti = crypto.randomUUID();
    const familyId = meta?.familyId || crypto.randomUUID();

    const refreshPayload: TokenPayload = {
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      jti: refreshJti,
      familyId,
      type: "refresh",
    };

    const refreshToken = jwt.sign(refreshPayload, config.jwtRefreshSecret, {
      expiresIn: config.jwtRefreshExpiresIn as SignOptions["expiresIn"],
      issuer: "repopilot-ai",
      audience: "repopilot-refresh",
    });

    const expiresAt = new Date(Date.now() + parseExpiryToMs(config.jwtRefreshExpiresIn));
    await RefreshToken.create({
      userId: user.id,
      jti: refreshJti,
      familyId,
      tokenHash: hashToken(refreshToken),
      expiresAt,
      ip: meta?.ip,
      userAgent: meta?.userAgent,
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: config.jwtAccessExpiresIn,
      refreshJti,
      familyId,
    };
  }

  static verifyAccessToken(token: string): TokenPayload {
    const decoded = jwt.verify(token, config.jwtSecret, {
      issuer: "repopilot-ai",
      audience: "repopilot-api",
    }) as TokenPayload;

    if (decoded.type !== "access" || !decoded.jti) {
      throw new Error("Invalid access token type.");
    }
    return decoded;
  }

  static verifyRefreshToken(token: string): TokenPayload {
    const decoded = jwt.verify(token, config.jwtRefreshSecret, {
      issuer: "repopilot-ai",
      audience: "repopilot-refresh",
    }) as TokenPayload;

    if (decoded.type !== "refresh" || !decoded.jti || !decoded.familyId) {
      throw new Error("Invalid refresh token type.");
    }
    return decoded;
  }

  static async isAccessTokenRevoked(jti: string): Promise<boolean> {
    const entry = await RevokedAccessToken.findOne({ jti }).lean();
    return Boolean(entry);
  }

  static async revokeAccessToken(jti: string, userId: string, expUnix?: number, reason = "logout"): Promise<void> {
    const expiresAt = expUnix
      ? new Date(expUnix * 1000)
      : new Date(Date.now() + parseExpiryToMs(config.jwtAccessExpiresIn));
    await RevokedAccessToken.updateOne(
      { jti },
      { $setOnInsert: { jti, userId, expiresAt, reason } },
      { upsert: true }
    );
  }

  static async revokeRefreshToken(rawToken: string): Promise<void> {
    try {
      const decoded = this.verifyRefreshToken(rawToken);
      await RefreshToken.updateOne(
        { jti: decoded.jti, revokedAt: { $exists: false } },
        { $set: { revokedAt: new Date() } }
      );
    } catch {
      // Ignore malformed/expired tokens on logout
    }
  }

  static async revokeAllUserSessions(userId: string): Promise<void> {
    await RefreshToken.updateMany(
      { userId, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } }
    );
  }

  static async rotateRefreshToken(
    rawToken: string,
    meta?: { ip?: string; userAgent?: string }
  ): Promise<{ tokens: TokenPair; decoded: TokenPayload; reuseDetected?: boolean }> {
    const decoded = this.verifyRefreshToken(rawToken);
    const stored = await RefreshToken.findOne({ jti: decoded.jti });

    if (!stored) {
      throw new Error("Refresh token not recognized.");
    }

    // Reuse detection: if an already-revoked token is replayed, revoke the entire token family!
    if (stored.revokedAt) {
      await RefreshToken.updateMany(
        { familyId: stored.familyId, revokedAt: { $exists: false } },
        { $set: { revokedAt: new Date() } }
      );
      const err: any = new Error("Refresh token reuse detected. All sessions in this family have been revoked.");
      err.code = "TOKEN_REUSE_DETECTED";
      throw err;
    }

    if (stored.expiresAt.getTime() < Date.now()) {
      throw new Error("Refresh token expired.");
    }

    const incomingHash = hashToken(rawToken);
    const hashMatches = crypto.timingSafeEqual(
      Buffer.from(incomingHash, "hex"),
      Buffer.from(stored.tokenHash, "hex")
    );
    if (!hashMatches) {
      throw new Error("Refresh token signature mismatch.");
    }

    const newPair = await this.issueTokenPair(
      {
        id: decoded.id,
        username: decoded.username,
        email: decoded.email,
        role: decoded.role,
      },
      { ...meta, familyId: stored.familyId }
    );

    stored.revokedAt = new Date();
    stored.replacedByJti = newPair.refreshJti;
    await stored.save();

    return {
      tokens: {
        accessToken: newPair.accessToken,
        refreshToken: newPair.refreshToken,
        expiresIn: newPair.expiresIn,
      },
      decoded,
    };
  }
}
