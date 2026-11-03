import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import axios from "axios";
import { User } from "../models/User";
import { config } from "../config/env";
import { AuthRequest } from "../middleware/authGuard";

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

      if (password.length < 6) {
        res.status(400).json({
          success: false,
          error: { message: "Password must be at least 6 characters long.", code: "WEAK_PASSWORD" },
        });
        return;
      }

      const existing = await User.findOne({ email: email.toLowerCase() });
      if (existing) {
        res.status(409).json({
          success: false,
          error: { message: "User with this email already exists.", code: "EMAIL_EXISTS" },
        });
        return;
      }

      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(password, salt);

      const user = await User.create({
        username,
        email: email.toLowerCase(),
        passwordHash,
        role: "developer",
        fullName: fullName || username,
        title: title || "Software Engineer",
        githubUsername: githubUsername || "",
      });

      const token = jwt.sign(
        { id: user._id.toString(), username: user.username, email: user.email, role: user.role },
        config.jwtSecret,
        { expiresIn: "7d" }
      );

      res.status(201).json({
        success: true,
        data: {
          token,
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
      res.status(500).json({
        success: false,
        error: { message: err.message || "Registration failed", code: "SERVER_ERROR" },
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

      const user = await User.findOne({ email: email.toLowerCase() });
      if (!user) {
        res.status(401).json({
          success: false,
          error: { message: "Invalid email or password credentials.", code: "INVALID_CREDENTIALS" },
        });
        return;
      }

      const isMatch = await bcrypt.compare(password, user.passwordHash);
      if (!isMatch) {
        res.status(401).json({
          success: false,
          error: { message: "Invalid email or password credentials.", code: "INVALID_CREDENTIALS" },
        });
        return;
      }

      const token = jwt.sign(
        { id: user._id.toString(), username: user.username, email: user.email, role: user.role },
        config.jwtSecret,
        { expiresIn: "7d" }
      );

      res.status(200).json({
        success: true,
        data: {
          token,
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
      res.status(500).json({
        success: false,
        error: { message: err.message || "Login failed", code: "SERVER_ERROR" },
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
          title: user.title || "Full-Stack Software Engineer",
          githubUsername: user.githubUsername || "",
          bio: user.bio || "",
          createdAt: user.createdAt,
        },
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: { message: err.message || "Failed to fetch profile", code: "SERVER_ERROR" },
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

      if (fullName !== undefined) user.fullName = fullName;
      if (title !== undefined) user.title = title;
      if (githubUsername !== undefined) user.githubUsername = githubUsername;
      if (bio !== undefined) user.bio = bio;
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
      res.status(500).json({
        success: false,
        error: { message: err.message || "Failed to update profile", code: "SERVER_ERROR" },
      });
    }
  }

  static async fetchGitHubRepos(req: Request, res: Response): Promise<void> {
    try {
      const { username } = req.params;
      if (!username) {
        res.status(400).json({
          success: false,
          error: { message: "GitHub username required", code: "USERNAME_REQUIRED" },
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
        `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=20`,
        { headers, timeout: 10000 }
      );

      const repos = resp.data.map((r: any) => ({
        id: r.id,
        name: r.name,
        fullName: r.full_name,
        description: r.description || "No description provided",
        url: r.html_url,
        stars: r.stargazers_count,
        language: r.language || "General",
        defaultBranch: r.default_branch || "main",
        updatedAt: r.updated_at,
      }));

      res.status(200).json({ success: true, data: repos });
    } catch (err: any) {
      res.status(err.response?.status || 500).json({
        success: false,
        error: {
          message: err.response?.data?.message || err.message || "Failed to fetch GitHub repos",
          code: "GITHUB_FETCH_ERROR",
        },
      });
    }
  }
}
