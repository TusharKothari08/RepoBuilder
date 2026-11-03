import mongoose from "mongoose";
import { config } from "./env";

export const connectDatabase = async (): Promise<boolean> => {
  try {
    mongoose.set("strictQuery", true);
    await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 3000,
    });
    console.log(`[Database] MongoDB connected successfully to ${config.mongoUri}`);
    return true;
  } catch (err: any) {
    console.warn(
      `[Database Warning] Could not connect to MongoDB at ${config.mongoUri}: ${err.message}.` +
      `\nRunning in memory/fallback mode for development/testing.`
    );
    return false;
  }
};

export const disconnectDatabase = async (): Promise<void> => {
  try {
    await mongoose.disconnect();
  } catch (err) {
    // ignore
  }
};
