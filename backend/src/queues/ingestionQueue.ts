import { Queue, Job } from "bullmq";
import { createRedisConnection } from "../config/redis";
import { logger } from "../utils/logger";
import { ingestionQueueDepth } from "../utils/metrics";

export const INGESTION_QUEUE_NAME = "repository-ingestion";

export interface IngestionJobData {
  repoId: string;
  userId: string;
  owner: string;
  repoName: string;
  fullName: string;
  branch: string;
  requestId?: string;
}

let queueInstance: Queue<IngestionJobData> | null = null;

export function getIngestionQueue(): Queue<IngestionJobData> {
  if (!queueInstance) {
    queueInstance = new Queue<IngestionJobData>(INGESTION_QUEUE_NAME, {
      connection: createRedisConnection(null) as any,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: "exponential",
          delay: 5000,
        },
        removeOnComplete: {
          age: 24 * 3600,
          count: 500,
        },
        removeOnFail: {
          age: 7 * 24 * 3600,
          count: 1000,
        },
      },
    });

    queueInstance.on("error", (err) => {
      logger.warn({ err: err.message }, "Ingestion queue Redis error");
    });
  }
  return queueInstance;
}

export async function enqueueIngestionJob(data: IngestionJobData): Promise<Job<IngestionJobData>> {
  const queue = getIngestionQueue();
  const jobId = `ingest-${data.repoId}`;

  // Remove any previous failed/completed job with the same ID so retries enqueue cleanly
  const existing = await queue.getJob(jobId);
  if (existing) {
    const state = await existing.getState();
    if (state === "completed" || state === "failed") {
      await existing.remove();
    }
  }

  const job = await queue.add("ingest-repository", data, { jobId });
  logger.info({ jobId: job.id, repoId: data.repoId, fullName: data.fullName }, "Enqueued ingestion job");
  return job;
}

export async function getIngestionJobStatus(jobId: string) {
  try {
    const queue = getIngestionQueue();
    const job = await queue.getJob(jobId);
    if (!job) return null;
    const state = await job.getState();
    return {
      id: job.id,
      state,
      progress: job.progress,
      attemptsMade: job.attemptsMade,
      failedReason: job.failedReason,
      timestamp: job.timestamp,
      finishedOn: job.finishedOn,
    };
  } catch (err: any) {
    logger.warn({ err: err.message, jobId }, "Failed to fetch ingestion job status");
    return null;
  }
}

export async function refreshQueueMetrics(): Promise<void> {
  try {
    const queue = getIngestionQueue();
    const counts = await queue.getJobCounts("waiting", "active", "delayed", "failed");
    ingestionQueueDepth.labels("waiting").set(counts.waiting || 0);
    ingestionQueueDepth.labels("active").set(counts.active || 0);
    ingestionQueueDepth.labels("delayed").set(counts.delayed || 0);
    ingestionQueueDepth.labels("failed").set(counts.failed || 0);
  } catch {
    // ignore metrics refresh failures when Redis is temporarily down
  }
}

export async function closeIngestionQueue(): Promise<void> {
  if (queueInstance) {
    await queueInstance.close();
    queueInstance = null;
  }
}
