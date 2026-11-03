import { Router } from "express";
import { RepoController } from "../controllers/repoController";
import { authGuard } from "../middleware/authGuard";
import { repoAccessGuard } from "../middleware/repoAccessGuard";
import { rateLimiter } from "../middleware/rateLimiter";

const router = Router();

// Apply auth to all repository endpoints
router.use(authGuard);

router.post("/import", rateLimiter(10, 60000), RepoController.importRepo);
router.get("/", RepoController.listRepos);

// Protected by repoAccessGuard (authorization boundary)
router.get("/:repoId", repoAccessGuard, RepoController.getRepo);
router.get("/:repoId/tree", repoAccessGuard, RepoController.getRepoTree);
router.get("/:repoId/file", repoAccessGuard, RepoController.getFileContent);
router.get("/:repoId/architecture", repoAccessGuard, RepoController.getArchitecture);
router.get("/:repoId/security", repoAccessGuard, RepoController.getSecurityAudit);
router.post("/:repoId/impact", repoAccessGuard, RepoController.analyzeImpact);
router.delete("/:repoId", repoAccessGuard, RepoController.deleteRepo);

export default router;
