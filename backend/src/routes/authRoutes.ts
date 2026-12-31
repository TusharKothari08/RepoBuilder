import { Router } from "express";
import { AuthController } from "../controllers/authController";
import { authGuard } from "../middleware/authGuard";
import { createRateLimiter } from "../middleware/rateLimiter";
import { config } from "../config/env";

const router = Router();

const authLimiter = createRateLimiter({
  maxRequests: config.rateLimitAuthMax,
  windowMs: config.rateLimitWindowMs,
  scope: "auth",
  keyStrategy: "ip",
});

router.post("/register", authLimiter, AuthController.register);
router.post("/login", authLimiter, AuthController.login);
router.post("/refresh", authLimiter, AuthController.refresh);
router.post("/logout", authGuard, AuthController.logout);
router.post("/logout-all", authGuard, AuthController.logoutAll);
router.get("/me", authGuard, AuthController.getProfile);
router.put("/profile", authGuard, AuthController.updateProfile);
router.get(
  "/github-repos/:username",
  authGuard,
  createRateLimiter({ maxRequests: 30, windowMs: config.rateLimitWindowMs, scope: "github_repos" }),
  AuthController.fetchGitHubRepos
);

export default router;
