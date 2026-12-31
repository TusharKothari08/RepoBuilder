import dotenv from "dotenv";
import path from "path";

dotenv.config();

const nodeEnv = process.env.NODE_ENV || "development";
const isProduction = nodeEnv === "production";

const INSECURE_DEFAULTS = new Set([
  "",
  "change-this-in-production-to-a-secure-random-32-char-key",
  "repopilot-dev-jwt-super-secret-key-32-chars-min",
  "repopilot-prod-jwt-super-secret-key-32-chars-min",
  "super-secret-repopilot-jwt-key-min-32-chars-long",
]);

function readSecret(name: string, devFallback: string): string {
  const val = process.env[name] || "";
  if (isProduction) {
    if (INSECURE_DEFAULTS.has(val) || val.length < 32) {
      throw new Error(
        `[Config Error] ${name} must be set to a strong unique secret (>= 32 chars) in production.`
      );
    }
    return val;
  }
  return val || devFallback;
}

export const config = {
  port: parseInt(process.env.PORT || "5000", 10),
  nodeEnv,
  isProduction,
  mongoUri: process.env.MONGO_URI || "mongodb://localhost:27017/repopilot",
  redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
  embeddedWorker: process.env.EMBEDDED_WORKER === "true",
  trustProxy: process.env.TRUST_PROXY || (isProduction ? "1" : "false"),

  // Authentication: short-lived access token + rotating refresh token
  jwtSecret: readSecret("JWT_SECRET", "repopilot-dev-jwt-access-secret-key-32-chars-min"),
  jwtRefreshSecret: readSecret(
    "JWT_REFRESH_SECRET",
    "repopilot-dev-jwt-refresh-secret-key-32-chars-min"
  ),
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || "12", 10),

  // Internal AI service auth & endpoint
  aiServiceUrl: process.env.AI_SERVICE_URL || "http://localhost:8000",
  aiServiceApiKey: readSecret(
    "AI_SERVICE_API_KEY",
    "repopilot-dev-internal-ai-service-key-32-chars"
  ),
  aiServiceHmacEnabled: process.env.AI_SERVICE_HMAC_ENABLED === "true",
  aiServiceTimeoutMs: parseInt(process.env.AI_SERVICE_TIMEOUT_MS || "120000", 10),

  // Metrics & observability
  logLevel: process.env.LOG_LEVEL || (isProduction ? "info" : "debug"),
  metricsToken: process.env.METRICS_TOKEN || "",

  // GitHub & uploads
  githubToken: process.env.GITHUB_TOKEN || "",
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:5173",
  uploadDir: process.env.UPLOAD_DIR || path.join(__dirname, "../../uploads"),
  maxFileSizeMb: parseInt(process.env.MAX_FILE_SIZE_MB || "10", 10),

  // Archive extraction sandboxing limits
  maxZipDownloadBytes: parseInt(process.env.MAX_ZIP_DOWNLOAD_BYTES || String(50 * 1024 * 1024), 10),
  maxZipEntries: parseInt(process.env.MAX_ZIP_ENTRIES || "5000", 10),
  maxExtractedSizeBytes: parseInt(
    process.env.MAX_EXTRACTED_SIZE_BYTES || String(100 * 1024 * 1024),
    10
  ),
  maxSingleFileBytes: parseInt(process.env.MAX_SINGLE_FILE_BYTES || String(512 * 1024), 10),
  maxCompressionRatio: parseInt(process.env.MAX_COMPRESSION_RATIO || "100", 10),
  maxZipPathDepth: parseInt(process.env.MAX_ZIP_PATH_DEPTH || "20", 10),

  // Rate limits
  rateLimitGlobalMax: parseInt(process.env.RATE_LIMIT_GLOBAL_MAX || "120", 10),
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || "60000", 10),
  rateLimitAuthMax: parseInt(process.env.RATE_LIMIT_AUTH_MAX || "15", 10),
  rateLimitImportMax: parseInt(process.env.RATE_LIMIT_IMPORT_MAX || "10", 10),
  rateLimitAiMax: parseInt(process.env.RATE_LIMIT_AI_MAX || "30", 10),
};
