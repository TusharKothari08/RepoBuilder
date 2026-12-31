import pino from "pino";
import { config } from "../config/env";

export const logger = pino({
  level: config.logLevel,
  base: {
    service: "repopilot-backend",
    env: config.nodeEnv,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers['x-internal-api-key']",
      "req.body.password",
      "req.body.refreshToken",
      "password",
      "passwordHash",
      "refreshToken",
      "token",
      "apiKey",
    ],
    censor: "[REDACTED]",
  },
});
