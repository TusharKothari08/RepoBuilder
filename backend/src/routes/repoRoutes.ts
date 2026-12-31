import { Router } from "express";
import { RepoController } from "../controllers/repoController";
import { authGuard } from "../middleware/authGuard";
import { repoAccessGuard } from "../middleware/repoAccessGuard";
import { createRateLimiter } from "../middleware/rateLimiter";
import { config } from "../config/env";

const router = Router();

router.use(authGuard);

const importLimiter = createRateLimiter({
  maxRequests: config.rateLimitImportMax,
  windowMs: config.rateLimitWindowMs,
  scope: "repo_import",
  keyStrategy: "user_or_ip",
});

const aiAnalysisLimiter = createRateLimiter({
  maxRequests: config.rateLimitAiMax,
  windowMs: config.rateLimitWindowMs,
  scope: "repo_ai_analysis",
  keyStrategy: "user_or_ip",
});

router.post("/import", importLimiter, RepoController.importRepo);
router.get("/", RepoController.listRepos);
router.get("/evaluations/latest", RepoController.getLatestEvaluationSummary);

// Protected by repoAccessGuard (authorization boundary)
router.get("/:repoId", repoAccessGuard, RepoController.getRepo);
router.get("/:repoId/status", repoAccessGuard, RepoController.getIngestionStatus);
router.post("/:repoId/retry", importLimiter, repoAccessGuard, RepoController.retryImport);
router.get("/:repoId/tree", repoAccessGuard, RepoController.getRepoTree);
router.get("/:repoId/file", repoAccessGuard, RepoController.getFileContent);
router.get("/:repoId/architecture", aiAnalysisLimiter, repoAccessGuard, RepoController.getArchitecture);
router.get("/:repoId/security", aiAnalysisLimiter, repoAccessGuard, RepoController.getSecurityAudit);
router.post("/:repoId/impact", aiAnalysisLimiter, repoAccessGuard, RepoController.analyzeImpact);
router.post("/:repoId/evaluate", aiAnalysisLimiter, repoAccessGuard, RepoController.runEvaluation);
router.delete("/:repoId", repoAccessGuard, RepoController.deleteRepo);

export default router;
