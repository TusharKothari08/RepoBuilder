import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import axios from "axios";
import { User } from "../models/User";
import { config } from "../config/env";
import { AuthRequest } from "../middleware/authGuard";
import { TokenService } from "../services/tokenService";
import { authEventsTotal } from "../utils/metrics";
import { logger } from "../utils/logger";

function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export class AuthController {
  static async register(req: Request, res: Response): Promise<void> {
    try {
      const { username, email, password, fullName, githubUsername, title } = req.body;

      if (!username || !email || !password) {
        res.status(400).json({
          success: false,
          error: { message: "Username, email, and password are required.", code: "VALIDATION_ERROR" },
        });
        return;
      }

      if (!validateEmail(String(email))) {
        res.status(400).json({
          success: false,
          error: { message: "Please provide a valid email address.", code: "INVALID_EMAIL" },
        });
        return;
      }

      if (String(password).length < 8) {
        res.status(400).json({
          success: false,
          error: { message: "Password must be at least 8 characters long.", code: "WEAK_PASSWORD" },
        });
        return;
      }

      const normalizedEmail = String(email).trim().toLowerCase();
      const existing = await User.findOne({ email: normalizedEmail });
      if (existing) {
        res.status(409).json({
          success: false,
          error: { message: "User with this email already exists.", code: "EMAIL_EXISTS" },
        });
        return;
      }

      const passwordHash = await bcrypt.hash(String(password), config.bcryptRounds);

      const user = await User.create({
        username: String(username).trim(),
        email: normalizedEmail,
        passwordHash,
        role: "developer",
        fullName: fullName ? String(fullName).trim() : String(username).trim(),
        title: title ? String(title).trim() : "Software Engineer",
        githubUsername: githubUsername ? String(githubUsername).trim() : "",
      });

      const tokens = await TokenService.issueTokenPair(
        {
          id: user._id.toString(),
          username: user.username,
          email: user.email,
          role: user.role,
        },
        { ip: req.ip, userAgent: req.get("user-agent") }
      );

      authEventsTotal.labels("register").inc();

      res.status(201).json({
        success: true,
        data: {
          token: tokens.accessToken,
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          expiresIn: tokens.expiresIn,
          user: {
            id: user._id.toString(),
            username: user.username,
            email: user.email,
            role: user.role,
            fullName: user.fullName,
            title: user.title,
            githubUsername: user.githubUsername,
          },
        },
      });
    } catch (err: any) {
      logger.error({ err }, "Registration failed");
      res.status(500).json({
        success: false,
        error: { message: "Registration failed.", code: "SERVER_ERROR" },
      });
    }
  }

  static async login(req: Request, res: Response): Promise<void> {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        res.status(400).json({
          success: false,
          error: { message: "Email and password are required.", code: "VALIDATION_ERROR" },
        });
        return;
      }

      const user = await User.findOne({ email: String(email).trim().toLowerCase() });
      if (!user) {
        authEventsTotal.labels("failed").inc();
        res.status(401).json({
          success: false,
          error: { message: "Invalid email or password credentials.", code: "INVALID_CREDENTIALS" },
        });
        return;
      }

      const isMatch = await bcrypt.compare(String(password), user.passwordHash);
      if (!isMatch) {
        authEventsTotal.labels("failed").inc();
        res.status(401).json({
          success: false,
          error: { message: "Invalid email or password credentials.", code: "INVALID_CREDENTIALS" },
        });
        return;
      }

      const tokens = await TokenService.issueTokenPair(
        {
          id: user._id.toString(),
          username: user.username,
          email: user.email,
          role: user.role,
        },
        { ip: req.ip, userAgent: req.get("user-agent") }
      );

      authEventsTotal.labels("login").inc();

      res.status(200).json({
        success: true,
        data: {
          token: tokens.accessToken,
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          expiresIn: tokens.expiresIn,
          user: {
            id: user._id.toString(),
            username: user.username,
            email: user.email,
            role: user.role,
            fullName: user.fullName || user.username,
            title: user.title || "Software Engineer",
            githubUsername: user.githubUsername || "",
          },
        },
      });
    } catch (err: any) {
      logger.error({ err }, "Login failed");
      res.status(500).json({
        success: false,
        error: { message: "Login failed.", code: "SERVER_ERROR" },
      });
    }
  }

  static async refresh(req: Request, res: Response): Promise<void> {
    try {
      const { refreshToken } = req.body;
      if (!refreshToken || typeof refreshToken !== "string") {
        res.status(400).json({
          success: false,
          error: { message: "Refresh token is required.", code: "REFRESH_TOKEN_REQUIRED" },
        });
        return;
      }

      const { tokens, decoded } = await TokenService.rotateRefreshToken(refreshToken, {
        ip: req.ip,
        userAgent: req.get("user-agent"),
      });

      authEventsTotal.labels("refresh").inc();

      res.status(200).json({
        success: true,
        data: {
          token: tokens.accessToken,
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          expiresIn: tokens.expiresIn,
          user: {
            id: decoded.id,
            username: decoded.username,
            email: decoded.email,
            role: decoded.role,
          },
        },
      });
    } catch (err: any) {
      if (err?.code === "TOKEN_REUSE_DETECTED") {
        authEventsTotal.labels("reuse_detected").inc();
        logger.warn({ ip: req.ip }, "Refresh token reuse detected — family revoked");
        res.status(401).json({
          success: false,
          error: { message: err.message, code: "TOKEN_REUSE_DETECTED" },
        });
        return;
      }
      authEventsTotal.labels("failed").inc();
      res.status(401).json({
        success: false,
        error: { message: "Invalid or expired refresh token.", code: "INVALID_REFRESH_TOKEN" },
      });
    }
  }

  static async logout(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { refreshToken } = req.body || {};
      if (refreshToken && typeof refreshToken === "string") {
        await TokenService.revokeRefreshToken(refreshToken);
      }
      if (req.user?.jti && req.user?.id) {
        await TokenService.revokeAccessToken(req.user.jti, req.user.id, req.user.exp, "logout");
      }
      authEventsTotal.labels("logout").inc();
      res.status(200).json({ success: true, message: "Signed out and tokens revoked." });
    } catch (err: any) {
      logger.error({ err }, "Logout failed");
      res.status(500).json({
        success: false,
        error: { message: "Failed to revoke session.", code: "LOGOUT_ERROR" },
      });
    }
  }

  static async logoutAll(req: AuthRequest, res: Response): Promise<void> {
    try {
      if (req.user?.id) {
        await TokenService.revokeAllUserSessions(req.user.id);
        if (req.user.jti) {
          await TokenService.revokeAccessToken(req.user.jti, req.user.id, req.user.exp, "logout_all");
        }
      }
      authEventsTotal.labels("logout_all").inc();
      res.status(200).json({ success: true, message: "All sessions revoked." });
    } catch (err: any) {
      logger.error({ err }, "Logout-all failed");
      res.status(500).json({
        success: false,
        error: { message: "Failed to revoke all sessions.", code: "LOGOUT_ERROR" },
      });
    }
  }

  static async getProfile(req: AuthRequest, res: Response): Promise<void> {
    try {
      const user = await User.findById(req.user?.id).select("-passwordHash");
      if (!user) {
        res.status(404).json({
          success: false,
          error: { message: "User profile not found.", code: "USER_NOT_FOUND" },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: {
          id: user._id.toString(),
          username: user.username,
          email: user.email,
          role: user.role,
          fullName: user.fullName || user.username,
          title: user.title || "Software Engineer",
          githubUsername: user.githubUsername || "",
          bio: user.bio || "",
          createdAt: user.createdAt,
        },
      });
    } catch (err: any) {
      logger.error({ err }, "Failed to fetch profile");
      res.status(500).json({
        success: false,
        error: { message: "Failed to fetch profile.", code: "SERVER_ERROR" },
      });
    }
  }

  static async updateProfile(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { fullName, title, githubUsername, bio } = req.body;
      const user = await User.findById(req.user?.id);
      if (!user) {
        res.status(404).json({
          success: false,
          error: { message: "User profile not found", code: "USER_NOT_FOUND" },
        });
        return;
      }

      if (fullName !== undefined) user.fullName = String(fullName).trim().slice(0, 120);
      if (title !== undefined) user.title = String(title).trim().slice(0, 120);
      if (githubUsername !== undefined) user.githubUsername = String(githubUsername).trim().slice(0, 64);
      if (bio !== undefined) user.bio = String(bio).trim().slice(0, 500);
      await user.save();

      res.status(200).json({
        success: true,
        data: {
          id: user._id.toString(),
          username: user.username,
          email: user.email,
          role: user.role,
          fullName: user.fullName,
          title: user.title,
          githubUsername: user.githubUsername,
          bio: user.bio,
        },
      });
    } catch (err: any) {
      logger.error({ err }, "Failed to update profile");
      res.status(500).json({
        success: false,
        error: { message: "Failed to update profile.", code: "SERVER_ERROR" },
      });
    }
  }

  static async fetchGitHubRepos(req: Request, res: Response): Promise<void> {
    try {
      const { username } = req.params;
      if (!username || !/^[a-zA-Z0-9-]+$/.test(username)) {
        res.status(400).json({
          success: false,
          error: { message: "Valid GitHub username required.", code: "USERNAME_REQUIRED" },
        });
        return;
      }

      const headers: Record<string, string> = {
        Accept: "application/vnd.github.v3+json",
        "User-Agent": "RepoPilot-AI",
      };
      if (config.githubToken) {
        headers["Authorization"] = `token ${config.githubToken}`;
      }

      const resp = await axios.get(
        `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=30`,
        { headers, timeout: 10000 }
      );

      const repos = resp.data.map((r: any) => ({
        id: r.id,
        name: r.name,
        fullName: r.full_name,
        description: r.description || "",
        url: r.html_url,
        stars: r.stargazers_count,
        language: r.language || "General",
        defaultBranch: r.default_branch || "main",
        updatedAt: r.updated_at,
      }));

      res.status(200).json({ success: true, data: repos });
    } catch (err: any) {
      res.status(err.response?.status || 502).json({
        success: false,
        error: {
          message: err.response?.data?.message || err.message || "Failed to fetch GitHub repos",
          code: "GITHUB_FETCH_ERROR",
        },
      });
    }
  }
}
