import { Router } from "express";
import { InvestigationController } from "../controllers/investigationController";
import { authGuard } from "../middleware/authGuard";
import { repoAccessGuard } from "../middleware/repoAccessGuard";
import { createRateLimiter } from "../middleware/rateLimiter";
import { config } from "../config/env";

const router = Router();

router.use(authGuard);

const investigateLimiter = createRateLimiter({
  maxRequests: config.rateLimitAiMax,
  windowMs: config.rateLimitWindowMs,
  scope: "log_investigate",
  keyStrategy: "user_or_ip",
});

router.post("/analyze", investigateLimiter, repoAccessGuard, InvestigationController.investigateLog);
router.get("/repo/:repoId", repoAccessGuard, InvestigationController.listInvestigations);
router.get("/:investigationId", InvestigationController.getInvestigation);

export default router;
