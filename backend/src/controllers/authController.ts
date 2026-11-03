import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../models/User";
import { config } from "../config/env";
import { AuthRequest } from "../middleware/authGuard";

export class AuthController {
  static async register(req: Request, res: Response): Promise<void> {
    try {
      const { username, email, password } = req.body;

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
}
