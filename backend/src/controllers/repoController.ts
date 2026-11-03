import { Response } from "express";
import fs from "fs";
import path from "path";
import { AuthRequest } from "../middleware/authGuard";
import { Repository } from "../models/Repository";
import { GitHubService } from "../services/gitHubService";
import { AIServiceClient } from "../services/aiServiceClient";
import { config } from "../config/env";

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
    } else {
      const stats = fs.statSync(fullPath);
      nodes.push({
        name: entry.name,
        path: relPath,
        type: "file",
        size: stats.size,
      });
    }
  }

  // Sort directories first, then alphabetically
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

      if (!url) {
        res.status(400).json({
          success: false,
          error: { message: "Repository URL is required.", code: "URL_REQUIRED" },
        });
        return;
      }

      const meta = GitHubService.parseRepoUrl(url);
      const targetBranch = branch || meta.defaultBranch;

      // Check if user already imported this repo
      let repo = await Repository.findOne({ userId, fullName: meta.fullName });
      if (repo && (repo.status === "COMPLETED" || repo.status === "INDEXING")) {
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
          url,
          branch: targetBranch,
          status: "QUEUED",
        });
      } else {
        repo.status = "QUEUED";
        repo.errorMessage = undefined;
        await repo.save();
      }

      // Respond immediately with QUEUED status
      res.status(202).json({
        success: true,
        message: "Repository import queued.",
        data: repo,
      });

      // Background process: download and index
      setImmediate(async () => {
        const repoId = repo!._id.toString();
        const localDir = path.join(config.uploadDir, "repos", repoId);

        try {
          repo!.status = "DOWNLOADING";
          await repo!.save();

          const extractedFiles = await GitHubService.downloadAndExtractFiles(
            meta.owner,
            meta.repo,
            targetBranch,
            localDir
          );

          repo!.status = "INDEXING";
          repo!.localPath = localDir;
          repo!.totalFiles = extractedFiles.length;
          await repo!.save();

          // Send to AI service
          const ingestPayload = {
            repo_id: repoId,
            repo_name: meta.fullName,
            branch: targetBranch,
            commit_sha: "HEAD",
            files: extractedFiles.map((f) => ({
              file_path: f.filePath,
              content: f.content,
            })),
          };

          const aiResp = await AIServiceClient.ingest(ingestPayload);

          repo!.status = "COMPLETED";
          repo!.totalChunks = aiResp.stats.total_chunks;
          repo!.indexedAt = new Date();
          await repo!.save();
        } catch (err: any) {
          console.error(`[Ingest Error] Repo ${repoId}:`, err);
          repo!.status = "FAILED";
          repo!.errorMessage = err.message || "Failed to download or index repository.";
          await repo!.save();
        }
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { message: err.message || "Failed to process repository URL", code: "IMPORT_ERROR" },
      });
    }
  }

  static async listRepos(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repos = await Repository.find({ userId: req.user?.id }).sort({ updatedAt: -1 });
      res.status(200).json({
        success: true,
        data: repos,
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: { message: err.message, code: "SERVER_ERROR" },
      });
    }
  }

  static async getRepo(req: AuthRequest, res: Response): Promise<void> {
    // repoAccessGuard verified ownership and attached repository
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
      res.status(500).json({
        success: false,
        error: { message: err.message, code: "TREE_ERROR" },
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

      const repoDir = repo.localPath || path.join(config.uploadDir, "repos", repo._id.toString());
      const normalizedReqPath = path.normalize(filePathQuery).replace(/^(\.\.(\/|\\|$))+/, "");
      const fullPath = path.join(repoDir, normalizedReqPath);

      // Path traversal security check
      if (!path.resolve(fullPath).startsWith(path.resolve(repoDir))) {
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
      res.status(500).json({
        success: false,
        error: { message: err.message, code: "FILE_READ_ERROR" },
      });
    }
  }

  static async deleteRepo(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repo = (req as any).repository;
      const repoId = repo._id.toString();

      // Delete from vector store
      await AIServiceClient.deleteRepoIndex(repoId);

      // Clean local directory
      const repoDir = repo.localPath || path.join(config.uploadDir, "repos", repoId);
      if (fs.existsSync(repoDir)) {
        fs.rmSync(repoDir, { recursive: true, force: true });
      }

      await Repository.findByIdAndDelete(repoId);

      res.status(200).json({
        success: true,
        message: "Repository and indexed vectors successfully removed.",
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: { message: err.message, code: "DELETE_ERROR" },
      });
    }
  }

  static async getArchitecture(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repo = (req as any).repository;
      const data = await AIServiceClient.getArchitecture(repo._id.toString());
      res.status(200).json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: { message: err.message || "Failed to load architecture graph", code: "ARCH_ERROR" },
      });
    }
  }

  static async getSecurityAudit(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repo = (req as any).repository;
      const data = await AIServiceClient.scanSecurity(repo._id.toString());
      res.status(200).json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: { message: err.message || "Failed to run security audit", code: "SEC_ERROR" },
      });
    }
  }

  static async analyzeImpact(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repo = (req as any).repository;
      const { targetFile, gitDiff } = req.body;
      const data = await AIServiceClient.analyzeImpact({
        repo_id: repo._id.toString(),
        target_file: targetFile,
        git_diff: gitDiff,
      });
      res.status(200).json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: { message: err.message || "Failed to analyze impact", code: "IMPACT_ERROR" },
      });
    }
  }
}
