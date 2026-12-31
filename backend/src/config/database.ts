import mongoose from "mongoose";
import { config } from "./env";
import { logger } from "../utils/logger";

export const connectDatabase = async (): Promise<boolean> => {
  try {
    mongoose.set("strictQuery", true);
    await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    logger.info("MongoDB connected successfully");
    return true;
  } catch (err: any) {
    logger.error({ err: err.message }, "Failed to connect to MongoDB");
    if (config.isProduction) {
      throw new Error(`MongoDB connection is required in production: ${err.message}`);
    }
    return false;
  }
};

export const disconnectDatabase = async (): Promise<void> => {
  try {
    await mongoose.disconnect();
  } catch {
    // ignore
  }
};
