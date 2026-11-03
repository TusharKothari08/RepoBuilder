import dotenv from "dotenv";
import path from "path";

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || "5000", 10),
  nodeEnv: process.env.NODE_ENV || "development",
  mongoUri: process.env.MONGO_URI || "mongodb://localhost:27017/repopilot",
  jwtSecret: process.env.JWT_SECRET || "repopilot-dev-jwt-super-secret-key-32-chars-min",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  aiServiceUrl: process.env.AI_SERVICE_URL || "http://localhost:8000",
  githubToken: process.env.GITHUB_TOKEN || "",
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173",
  uploadDir: process.env.UPLOAD_DIR || path.join(__dirname, "../../uploads"),
  maxFileSizeMb: parseInt(process.env.MAX_FILE_SIZE_MB || "10", 10),
};
