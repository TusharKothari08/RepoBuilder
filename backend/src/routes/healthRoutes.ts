import { Router, Response } from "express";
import mongoose from "mongoose";
import { AIServiceClient } from "../services/aiServiceClient";
import { pingRedis } from "../config/redis";
import { AuthRequest } from "../middleware/authGuard";

const router = Router();

router.get("/", async (req: AuthRequest, res: Response) => {
  const dbStatus = mongoose.connection.readyState === 1 ? "CONNECTED" : "DISCONNECTED";
  const [redisHealth, aiHealth] = await Promise.all([
    pingRedis(),
    AIServiceClient.checkHealth(req.requestId),
  ]);

  const isHealthy =
    dbStatus === "CONNECTED" &&
    redisHealth.status === "CONNECTED" &&
    aiHealth?.status === "HEALTHY";

  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? "HEALTHY" : "DEGRADED",
    service: "RepoPilot AI Application Backend",
    version: "2.0.0",
    database: dbStatus,
    redis: redisHealth,
    aiService: aiHealth,
    timestamp: new Date().toISOString(),
  });
});

export default router;
