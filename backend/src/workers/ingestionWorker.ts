import path from "path";
import { Worker, Job } from "bullmq";
import { config } from "../config/env";
import { connectDatabase, disconnectDatabase } from "../config/database";
import { createRedisConnection } from "../config/redis";
import { Repository } from "../models/Repository";
import { GitHubService } from "../services/gitHubService";
import { AIServiceClient } from "../services/aiServiceClient";
import { INGESTION_QUEUE_NAME, IngestionJobData } from "../queues/ingestionQueue";
import { logger } from "../utils/logger";
import { ingestionJobsTotal } from "../utils/metrics";

async function processIngestionJob(job: Job<IngestionJobData>): Promise<{ totalChunks: number; totalFiles: number }> {
  const { repoId, owner, repoName, fullName, branch, requestId } = job.data;
  const localDir = path.join(config.uploadDir, "repos", repoId);

  logger.info({ jobId: job.id, repoId, fullName, attempt: job.attemptsMade + 1 }, "Starting repository ingestion");

  const repo = await Repository.findById(repoId);
  if (!repo) {
    logger.warn({ repoId, jobId: job.id }, "Repository record deleted before ingestion ran");
    return { totalChunks: 0, totalFiles: 0 };
  }

  try {
    repo.status = "DOWNLOADING";
    repo.ingestionProgress = 15;
    repo.errorMessage = undefined;
    await repo.save();
    await job.updateProgress(15);

    const details = await GitHubService.fetchRepoDetails(owner, repoName);
    const resolvedBranch = branch || details.default_branch || "main";

    const extractedFiles = await GitHubService.downloadAndExtractFiles(
      owner,
      repoName,
      resolvedBranch,
      localDir
    );

    if (extractedFiles.length === 0) {
      throw new Error("No eligible source code files were found in the repository archive.");
    }

    repo.status = "INDEXING";
    repo.localPath = localDir;
    repo.branch = resolvedBranch;
    repo.totalFiles = extractedFiles.length;
    repo.ingestionProgress = 55;
    await repo.save();
    await job.updateProgress(55);

    const aiResp = await AIServiceClient.ingest(
      {
        repo_id: repoId,
        repo_name: fullName,
        branch: resolvedBranch,
        commit_sha: repo.commitSha || "HEAD",
        files: extractedFiles.map((f) => ({
          file_path: f.filePath,
          content: f.content,
        })),
      },
      requestId
    );

    repo.status = "COMPLETED";
    repo.totalChunks = aiResp.stats.total_chunks;
    repo.ingestionProgress = 100;
    repo.indexedAt = new Date();
    repo.errorMessage = undefined;
    await repo.save();
    await job.updateProgress(100);

    ingestionJobsTotal.labels("completed").inc();
    logger.info(
      { jobId: job.id, repoId, fullName, totalFiles: extractedFiles.length, totalChunks: aiResp.stats.total_chunks },
      "Repository ingestion completed"
    );

    return { totalChunks: aiResp.stats.total_chunks, totalFiles: extractedFiles.length };
  } catch (err: any) {
    const isFinalAttempt = job.attemptsMade + 1 >= (job.opts.attempts || 1);
    logger.error(
      { err: err.message, jobId: job.id, repoId, attempt: job.attemptsMade + 1, isFinalAttempt },
      "Repository ingestion attempt failed"
    );

    if (isFinalAttempt) {
      ingestionJobsTotal.labels("failed").inc();
      repo.status = "FAILED";
      repo.errorMessage = err.message || "Failed to download or index repository.";
      await repo.save();
    } else {
      repo.status = "QUEUED";
      repo.errorMessage = `Retrying after error: ${err.message}`;
      await repo.save();
    }
    throw err;
  }
}

export function startIngestionWorker(): Worker<IngestionJobData> {
  const concurrency = parseInt(process.env.INGESTION_WORKER_CONCURRENCY || "2", 10);
  const worker = new Worker<IngestionJobData>(INGESTION_QUEUE_NAME, processIngestionJob, {
    connection: createRedisConnection(null) as any,
    concurrency,
    lockDuration: 120_000,
    stalledInterval: 30_000,
  });

  worker.on("ready", () => {
    logger.info({ queue: INGESTION_QUEUE_NAME, concurrency }, "Ingestion worker ready");
  });

  worker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, "Ingestion job failed");
  });

  worker.on("error", (err) => {
    logger.error({ err: err.message }, "Ingestion worker error");
  });

  return worker;
}

// Standalone worker entrypoint (`node dist/workers/ingestionWorker.js`)
if (require.main === module) {
  (async () => {
    await connectDatabase();
    const worker = startIngestionWorker();

    const shutdown = async (signal: string) => {
      logger.info({ signal }, "Shutting down ingestion worker gracefully");
      await worker.close();
      await disconnectDatabase();
      process.exit(0);
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  })().catch((err) => {
    logger.fatal({ err: err.message }, "Fatal error starting ingestion worker");
    process.exit(1);
  });
}
