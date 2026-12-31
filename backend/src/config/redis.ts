import IORedis from "ioredis";
import { config } from "./env";
import { logger } from "../utils/logger";

let sharedClient: IORedis | null = null;

export function createRedisConnection(maxRetriesPerRequest: number | null = null): IORedis {
  const client = new IORedis(config.redisUrl, {
    maxRetriesPerRequest,
    enableReadyCheck: true,
    lazyConnect: true,
    retryStrategy(times) {
      if (!config.isProduction && times > 3) {
        return null;
      }
      return Math.min(times * 200, 3000);
    },
  });

  client.on("error", (err) => {
    logger.warn({ err: err.message }, "Redis connection error");
  });

  return client;
}

export function getRedisClient(): IORedis {
  if (!sharedClient) {
    sharedClient = createRedisConnection(1);
    sharedClient.connect().catch((err) => {
      logger.warn({ err: err.message }, "Initial Redis connection failed");
    });
  }
  return sharedClient;
}

export async function pingRedis(): Promise<{ status: "CONNECTED" | "DISCONNECTED"; error?: string }> {
  try {
    const client = getRedisClient();
    const res = await client.ping();
    return { status: res === "PONG" ? "CONNECTED" : "DISCONNECTED" };
  } catch (err: any) {
    return { status: "DISCONNECTED", error: err.message };
  }
}

export async function closeRedis(): Promise<void> {
  if (sharedClient) {
    try {
      await sharedClient.quit();
    } catch {
      sharedClient.disconnect();
    }
    sharedClient = null;
  }
}
