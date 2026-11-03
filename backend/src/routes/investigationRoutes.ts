import { Router } from "express";
import { InvestigationController } from "../controllers/investigationController";
import { authGuard } from "../middleware/authGuard";
import { repoAccessGuard } from "../middleware/repoAccessGuard";
import { rateLimiter } from "../middleware/rateLimiter";

const router = Router();

router.use(authGuard);

router.post("/analyze", rateLimiter(15, 60000), repoAccessGuard, InvestigationController.investigateLog);
router.get("/repo/:repoId", repoAccessGuard, InvestigationController.listInvestigations);
router.get("/:investigationId", InvestigationController.getInvestigation);

export default router;
