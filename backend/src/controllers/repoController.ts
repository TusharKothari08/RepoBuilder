import { Response } from "express";
import fs from "fs";
import path from "path";
import { AuthRequest } from "../middleware/authGuard";
import { Repository } from "../models/Repository";
import { EvaluationRun } from "../models/EvaluationRun";
import { Conversation } from "../models/Conversation";
import { Message } from "../models/Message";
import { Investigation } from "../models/Investigation";
import { GitHubService, isPathStrictlyInside } from "../services/gitHubService";
import { AIServiceClient } from "../services/aiServiceClient";
import { enqueueIngestionJob, getIngestionJobStatus } from "../queues/ingestionQueue";
import { config } from "../config/env";
import { logger } from "../utils/logger";

function serverErrorMessage(err: any, fallback: string): string {
  return config.isProduction ? fallback : err?.message || fallback;
}

export interface TreeNode {
  name: string;
  path: string;
  type: "file" | "directory";
  size?: number;
  children?: TreeNode[];
}

function buildFileTree(dir: string, baseDir: string): TreeNode[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const nodes: TreeNode[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    const relPath = path.relative(baseDir, fullPath).replace(/\\/g, "/");

    if (entry.isDirectory()) {
      nodes.push({
        name: entry.name,
        path: relPath,
        type: "directory",
        children: buildFileTree(fullPath, baseDir),
      });
    } else if (entry.isFile()) {
      const stats = fs.statSync(fullPath);
      nodes.push({
        name: entry.name,
        path: relPath,
        type: "file",
        size: stats.size,
      });
    }
  }

  return nodes.sort((a, b) => {
    if (a.type === b.type) return a.name.localeCompare(b.name);
    return a.type === "directory" ? -1 : 1;
  });
}

export class RepoController {
  static async importRepo(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { url, branch } = req.body;
      const userId = req.user?.id;

      if (!url || typeof url !== "string") {
        res.status(400).json({
          success: false,
          error: { message: "Repository URL is required.", code: "URL_REQUIRED" },
        });
        return;
      }

      const meta = GitHubService.parseRepoUrl(url);
      const targetBranch = typeof branch === "string" && branch.trim() ? branch.trim() : meta.defaultBranch;

      // Check if user already imported this repo
      let repo = await Repository.findOne({ userId, fullName: meta.fullName });
      if (repo && ["COMPLETED", "INDEXING", "DOWNLOADING", "QUEUED"].includes(repo.status)) {
        res.status(409).json({
          success: false,
          error: {
            message: `Repository '${meta.fullName}' is already imported with status: ${repo.status}.`,
            code: "REPO_ALREADY_EXISTS",
          },
          data: repo,
        });
        return;
      }

      if (!repo) {
        repo = await Repository.create({
          userId,
          name: meta.repo,
          fullName: meta.fullName,
          url: url.trim(),
          branch: targetBranch,
          status: "QUEUED",
          ingestionProgress: 0,
        });
      } else {
        repo.status = "QUEUED";
        repo.branch = targetBranch;
        repo.ingestionProgress = 0;
        repo.errorMessage = undefined;
        await repo.save();
      }

      // Enqueue durable background job in BullMQ / Redis (replaces setImmediate)
      try {
        const job = await enqueueIngestionJob({
          repoId: repo._id.toString(),
          userId: String(userId),
          owner: meta.owner,
          repoName: meta.repo,
          fullName: meta.fullName,
          branch: targetBranch,
          requestId: req.requestId,
        });
        repo.ingestionJobId = job.id;
        await repo.save();
      } catch (queueErr: any) {
        logger.error({ err: queueErr.message, repoId: repo._id.toString() }, "Failed to enqueue ingestion job");
        repo.status = "FAILED";
        repo.errorMessage = "Ingestion queue is temporarily unavailable. Please retry.";
        await repo.save();
        res.status(503).json({
          success: false,
          error: {
            message: "Background ingestion queue is unavailable. Please ensure Redis and the worker are running.",
            code: "QUEUE_UNAVAILABLE",
          },
        });
        return;
      }

      res.status(202).json({
        success: true,
        message: "Repository import enqueued for durable background processing.",
        data: repo,
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { message: err.message || "Failed to process repository URL", code: "IMPORT_ERROR" },
      });
    }
  }

  static async retryImport(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repo = (req as any).repository;
      if (repo.status !== "FAILED") {
        res.status(409).json({
          success: false,
          error: {
            message: `Only FAILED repositories can be retried (current status: ${repo.status}).`,
            code: "INVALID_STATE",
          },
        });
        return;
      }

      const meta = GitHubService.parseRepoUrl(repo.url);
      repo.status = "QUEUED";
      repo.errorMessage = undefined;
      repo.ingestionProgress = 0;

      const job = await enqueueIngestionJob({
        repoId: repo._id.toString(),
        userId: String(req.user?.id),
        owner: meta.owner,
        repoName: meta.repo,
        fullName: meta.fullName,
        branch: repo.branch || meta.defaultBranch,
        requestId: req.requestId,
      });

      repo.ingestionJobId = job.id;
      await repo.save();

      res.status(202).json({
        success: true,
        message: "Repository ingestion re-queued.",
        data: repo,
      });
    } catch (err: any) {
      logger.error({ err: err.message }, "Retry import failed");
      res.status(503).json({
        success: false,
        error: { message: err.message || "Failed to re-queue ingestion job.", code: "QUEUE_UNAVAILABLE" },
      });
    }
  }

  static async getIngestionStatus(req: AuthRequest, res: Response): Promise<void> {
    const repo = (req as any).repository;
    const jobStatus = repo.ingestionJobId ? await getIngestionJobStatus(repo.ingestionJobId) : null;
    res.status(200).json({
      success: true,
      data: {
        repoId: repo._id,
        status: repo.status,
        progress: repo.ingestionProgress ?? (repo.status === "COMPLETED" ? 100 : 0),
        errorMessage: repo.errorMessage,
        job: jobStatus,
      },
    });
  }

  static async listRepos(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repos = await Repository.find({ userId: req.user?.id }).sort({ updatedAt: -1 });
      res.status(200).json({
        success: true,
        data: repos,
      });
    } catch (err: any) {
      logger.error({ err, requestId: req.requestId }, "Failed to list repositories");
      res.status(500).json({
        success: false,
        error: { message: serverErrorMessage(err, "Failed to list repositories."), code: "SERVER_ERROR" },
      });
    }
  }

  static async getRepo(req: AuthRequest, res: Response): Promise<void> {
    const repo = (req as any).repository;
    res.status(200).json({
      success: true,
      data: repo,
    });
  }

  static async getRepoTree(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repo = (req as any).repository;
      const repoDir = repo.localPath || path.join(config.uploadDir, "repos", repo._id.toString());

      if (!fs.existsSync(repoDir)) {
        res.status(404).json({
          success: false,
          error: { message: "Repository source files not found on disk.", code: "FILES_NOT_FOUND" },
        });
        return;
      }

      const tree = buildFileTree(repoDir, repoDir);
      res.status(200).json({
        success: true,
        data: {
          repoId: repo._id,
          tree,
        },
      });
    } catch (err: any) {
      logger.error({ err, requestId: req.requestId }, "Failed to build repository file tree");
      res.status(500).json({
        success: false,
        error: { message: serverErrorMessage(err, "Failed to load repository tree."), code: "TREE_ERROR" },
      });
    }
  }

  static async getFileContent(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repo = (req as any).repository;
      const filePathQuery = req.query.path as string;

      if (!filePathQuery) {
        res.status(400).json({
          success: false,
          error: { message: "File path parameter 'path' is required.", code: "PATH_REQUIRED" },
        });
        return;
      }

      if (filePathQuery.includes("\0") || filePathQuery.includes("..")) {
        res.status(403).json({
          success: false,
          error: { message: "Access denied. Invalid file path.", code: "FORBIDDEN_PATH" },
        });
        return;
      }

      const repoDir = repo.localPath || path.join(config.uploadDir, "repos", repo._id.toString());
      const fullPath = path.resolve(repoDir, filePathQuery);

      if (!isPathStrictlyInside(repoDir, fullPath)) {
        res.status(403).json({
          success: false,
          error: { message: "Access denied. Path traversal detected.", code: "FORBIDDEN_PATH" },
        });
        return;
      }

      if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.status(404).json({
          success: false,
          error: { message: `File '${filePathQuery}' not found in repository.`, code: "FILE_NOT_FOUND" },
        });
        return;
      }

      const content = fs.readFileSync(fullPath, "utf-8");
      const ext = path.extname(fullPath).slice(1);

      res.status(200).json({
        success: true,
        data: {
          filePath: filePathQuery,
          extension: ext,
          content,
          lineCount: content.split("\n").length,
        },
      });
    } catch (err: any) {
      logger.error({ err, requestId: req.requestId }, "Failed to read repository file");
      res.status(500).json({
        success: false,
        error: { message: serverErrorMessage(err, "Failed to read repository file."), code: "FILE_READ_ERROR" },
      });
    }
  }

  static async deleteRepo(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repo = (req as any).repository;
      const repoId = repo._id.toString();

      await AIServiceClient.deleteRepoIndex(repoId, req.requestId);

      const repoDir = repo.localPath || path.join(config.uploadDir, "repos", repoId);
      if (fs.existsSync(repoDir)) {
        fs.rmSync(repoDir, { recursive: true, force: true });
      }

      const conversations = await Conversation.find({ repoId: repo._id }).select("_id").lean();
      const conversationIds = conversations.map((c) => c._id);
      if (conversationIds.length > 0) {
        await Message.deleteMany({ conversationId: { $in: conversationIds } });
      }
      await Promise.all([
        Conversation.deleteMany({ repoId: repo._id }),
        Investigation.deleteMany({ repoId: repo._id }),
        EvaluationRun.deleteMany({ repoId: repo._id }),
      ]);
      await Repository.findByIdAndDelete(repoId);

      res.status(200).json({
        success: true,
        message: "Repository, conversations, investigations, and indexed vectors successfully removed.",
      });
    } catch (err: any) {
      logger.error({ err, requestId: req.requestId }, "Failed to delete repository");
      res.status(500).json({
        success: false,
        error: { message: serverErrorMessage(err, "Failed to delete repository."), code: "DELETE_ERROR" },
      });
    }
  }

  static async getArchitecture(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repo = (req as any).repository;
      const data = await AIServiceClient.getArchitecture(repo._id.toString(), req.requestId);
      res.status(200).json({ success: true, data });
    } catch (err: any) {
      res.status(err.response?.status || 502).json({
        success: false,
        error: { message: err.response?.data?.detail || err.message || "Failed to load architecture graph", code: "ARCH_ERROR" },
      });
    }
  }

  static async getSecurityAudit(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repo = (req as any).repository;
      const data = await AIServiceClient.scanSecurity(repo._id.toString(), req.requestId);
      res.status(200).json({ success: true, data });
    } catch (err: any) {
      res.status(err.response?.status || 502).json({
        success: false,
        error: { message: err.response?.data?.detail || err.message || "Failed to run security audit", code: "SEC_ERROR" },
      });
    }
  }

  static async analyzeImpact(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repo = (req as any).repository;
      const { targetFile, gitDiff } = req.body;
      const data = await AIServiceClient.analyzeImpact(
        {
          repo_id: repo._id.toString(),
          target_file: targetFile,
          git_diff: gitDiff,
        },
        req.requestId
      );
      res.status(200).json({ success: true, data });
    } catch (err: any) {
      res.status(err.response?.status || 502).json({
        success: false,
        error: { message: err.response?.data?.detail || err.message || "Failed to analyze impact", code: "IMPACT_ERROR" },
      });
    }
  }

  static async runEvaluation(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repo = (req as any).repository;
      const aiResult = await AIServiceClient.runEvaluation(repo._id.toString(), req.requestId);

      // Persist real benchmark result in MongoDB so dashboard/sidebar display live metrics
      await EvaluationRun.create({
        userId: req.user?.id,
        repoId: repo._id,
        benchmarkName: aiResult.benchmark_name,
        totalQuestions: aiResult.total_questions,
        hits: aiResult.hits,
        recallAtK: aiResult.recall_at_k,
        meanReciprocalRank: aiResult.mean_reciprocal_rank,
        durationMs: aiResult.duration_ms,
        results: aiResult.results || [],
      });

      res.status(200).json({ success: true, data: aiResult });
    } catch (err: any) {
      res.status(err.response?.status || 502).json({
        success: false,
        error: {
          message: err.response?.data?.detail || err.message || "Failed to run evaluation benchmark",
          code: "EVAL_ERROR",
        },
      });
    }
  }

  static async getLatestEvaluationSummary(req: AuthRequest, res: Response): Promise<void> {
    try {
      const latest = await EvaluationRun.findOne({ userId: req.user?.id })
        .sort({ createdAt: -1 })
        .lean();
      res.status(200).json({ success: true, data: latest });
    } catch (err: any) {
      logger.error({ err, requestId: req.requestId }, "Failed to fetch latest evaluation summary");
      res.status(500).json({
        success: false,
        error: { message: serverErrorMessage(err, "Failed to fetch evaluation summary."), code: "EVAL_SUMMARY_ERROR" },
      });
    }
  }
}
