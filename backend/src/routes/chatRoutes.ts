import { Router } from "express";
import { ChatController } from "../controllers/chatController";
import { authGuard } from "../middleware/authGuard";
import { repoAccessGuard } from "../middleware/repoAccessGuard";
import { createRateLimiter } from "../middleware/rateLimiter";
import { config } from "../config/env";

const router = Router();

router.use(authGuard);

const askLimiter = createRateLimiter({
  maxRequests: config.rateLimitAiMax,
  windowMs: config.rateLimitWindowMs,
  scope: "chat_ask",
  keyStrategy: "user_or_ip",
});

router.get("/conversations/:repoId", repoAccessGuard, ChatController.listConversations);
router.post("/conversations/:repoId", repoAccessGuard, ChatController.createConversation);
router.get("/messages/:conversationId", ChatController.getMessages);
router.post("/ask", askLimiter, repoAccessGuard, ChatController.askQuestion);

export default router;
