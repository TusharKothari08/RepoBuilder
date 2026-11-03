import express from "express";
import cors from "cors";
import fs from "fs";
import { config } from "./config/env";
import { connectDatabase } from "./config/database";
import { errorHandler } from "./middleware/errorHandler";

import authRoutes from "./routes/authRoutes";
import repoRoutes from "./routes/repoRoutes";
import chatRoutes from "./routes/chatRoutes";
import investigationRoutes from "./routes/investigationRoutes";
import healthRoutes from "./routes/healthRoutes";

export const app = express();

// Ensure upload directories exist
if (!fs.existsSync(config.uploadDir)) {
  fs.mkdirSync(config.uploadDir, { recursive: true });
}

// Middleware
app.use(cors({ origin: "*", credentials: true }));
app.use(express.json({ limit: "20mb" }));
app.use(express.urlencoded({ extended: true, limit: "20mb" }));

// Mount API Routes
app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/repositories", repoRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/investigations", investigationRoutes);

// Root route
app.get("/", (req, res) => {
  res.status(200).json({
    name: "RepoPilot AI API",
    version: "1.0.0",
    docs: "/api/health",
  });
});

// Centralized Error Handler
app.use(errorHandler);

// Start server if not running in test suite
if (process.env.NODE_ENV !== "test") {
  connectDatabase().then(() => {
    app.listen(config.port, () => {
      console.log(`[RepoPilot Backend] Server running on http://localhost:${config.port}`);
    });
  });
}
