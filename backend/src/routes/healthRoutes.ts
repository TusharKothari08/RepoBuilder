import { Router, Request, Response } from "express";
import { AIServiceClient } from "../services/aiServiceClient";
import mongoose from "mongoose";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  const dbStatus = mongoose.connection.readyState === 1 ? "CONNECTED" : "DISCONNECTED";
  const aiHealth = await AIServiceClient.checkHealth();

  res.status(200).json({
    status: "HEALTHY",
    service: "RepoPilot AI Application Backend",
    version: "1.0.0",
    database: dbStatus,
    aiService: aiHealth,
    timestamp: new Date().toISOString(),
  });
});

export default router;
