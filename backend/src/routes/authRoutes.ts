import { Router } from "express";
import { AuthController } from "../controllers/authController";
import { authGuard } from "../middleware/authGuard";
import { rateLimiter } from "../middleware/rateLimiter";

const router = Router();

// Rate limit login/register to 20 requests per minute
router.post("/register", rateLimiter(20, 60000), AuthController.register);
router.post("/login", rateLimiter(20, 60000), AuthController.login);
router.get("/me", authGuard, AuthController.getProfile);

export default router;
