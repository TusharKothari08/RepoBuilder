import { Router } from "express";
import { ChatController } from "../controllers/chatController";
import { authGuard } from "../middleware/authGuard";
import { repoAccessGuard } from "../middleware/repoAccessGuard";
import { rateLimiter } from "../middleware/rateLimiter";

const router = Router();

router.use(authGuard);

router.get("/conversations/:repoId", repoAccessGuard, ChatController.listConversations);
router.post("/conversations/:repoId", repoAccessGuard, ChatController.createConversation);
router.get("/messages/:conversationId", ChatController.getMessages);
router.post("/ask", rateLimiter(30, 60000), repoAccessGuard, ChatController.askQuestion);

export default router;
