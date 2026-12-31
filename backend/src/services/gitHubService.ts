import axios from "axios";
import AdmZip from "adm-zip";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { config } from "../config/env";

export interface RepoMetadata {
  owner: string;
  repo: string;
  fullName: string;
  defaultBranch: string;
}

export interface ExtractedFile {
  filePath: string;
  content: string;
  sizeBytes: number;
}

const IGNORED_DIRS = new Set([
  ".git", "node_modules", "vendor", "__pycache__", ".venv", "venv", "dist", "build", "out", ".next",
]);

const IGNORED_EXTS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".ico", ".svg", ".exe", ".dll", ".zip", ".tar", ".gz",
  ".pdf", ".woff", ".woff2", ".ttf", ".mp4", ".mp3", ".lock",
]);

const SYMLINK_MODE_MASK = 0o170000;
const SYMLINK_MODE_VALUE = 0o120000;

/**
 * Verifies `targetPath` is strictly contained within `baseDir`,
 * avoiding prefix-collision bugs (e.g. /repos/abc vs /repos/abcdef).
 */
export function isPathStrictlyInside(baseDir: string, targetPath: string): boolean {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  const rel = path.relative(resolvedBase, resolvedTarget);
  return Boolean(rel) && !rel.startsWith("..") && !path.isAbsolute(rel);
}

/**
 * Rejects unsafe archive entry paths (null bytes, control chars, Windows drive letters,
 * excessive depth, or parent-directory traversal segments).
 */
export function isUnsafeArchiveEntryPath(entryPath: string): string | null {
  if (!entryPath || entryPath.includes("\0")) {
    return "Entry path contains null byte or is empty";
  }
  if (/[\x00-\x1f\x7f]/.test(entryPath)) {
    return "Entry path contains control characters";
  }
  if (/^[a-zA-Z]:/.test(entryPath) || entryPath.startsWith("/") || entryPath.startsWith("\\")) {
    return "Entry path must be relative";
  }
  const normalized = entryPath.replace(/\\/g, "/");
  const segments = normalized.split("/");
  if (segments.some((s) => s === "..")) {
    return "Entry path contains parent directory traversal";
  }
  if (segments.length > config.maxZipPathDepth) {
    return `Entry path exceeds maximum nesting depth (${config.maxZipPathDepth})`;
  }
  return null;
}

export class GitHubService {
  /**
   * Parses and strictly validates a real GitHub repository URL.
   */
  static parseRepoUrl(urlStr: string): RepoMetadata {
    const cleanUrl = urlStr.trim().replace(/\.git$/, "").replace(/\/$/, "");
    const match = cleanUrl.match(/^https?:\/\/github\.com\/([a-zA-Z0-9_\-.]+)\/([a-zA-Z0-9_\-.]+)$/);

    if (!match) {
      throw new Error(
        "Invalid GitHub repository URL. Expected format: https://github.com/owner/repository"
      );
    }

    const owner = match[1];
    const repo = match[2];
    if (owner === ".." || repo === ".." || owner === "." || repo === ".") {
      throw new Error("Invalid GitHub repository owner or name.");
    }

    return {
      owner,
      repo,
      fullName: `${owner}/${repo}`,
      defaultBranch: "main",
    };
  }

  /**
   * Fetches real repository metadata from the GitHub REST API (no fake fallback).
   */
  static async fetchRepoDetails(owner: string, repo: string): Promise<any> {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github.v3+json",
      "User-Agent": "RepoPilot-AI-Assistant",
    };
    if (config.githubToken) {
      headers["Authorization"] = `token ${config.githubToken}`;
    }

    try {
      const response = await axios.get(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
        { headers, timeout: 10000 }
      );
      return response.data;
    } catch (err: any) {
      if (err.response?.status === 404) {
        throw new Error(`GitHub repository '${owner}/${repo}' not found or is private.`);
      }
      if (err.response?.status === 403 && err.response?.headers["x-ratelimit-remaining"] === "0") {
        throw new Error("GitHub API rate limit exceeded. Configure GITHUB_TOKEN or try again later.");
      }
      throw new Error(
        err.response?.data?.message || `Failed to fetch metadata for '${owner}/${repo}': ${err.message}`
      );
    }
  }

  /**
   * Safely extracts a ZIP buffer into a sandboxed staging directory with strict
   * archive-bomb, symlink, entry-count, size, and Zip Slip checks, then swaps
   * into `destinationDir` atomically.
   */
  static extractZipBufferSandboxed(zipBuffer: Buffer, destinationDir: string): ExtractedFile[] {
    if (zipBuffer.length === 0) {
      throw new Error("Downloaded archive is empty.");
    }
    // Verify PK zip magic signature
    if (zipBuffer.length < 4 || zipBuffer[0] !== 0x50 || zipBuffer[1] !== 0x4b) {
      throw new Error("Invalid archive format: missing ZIP magic header.");
    }

    const zip = new AdmZip(zipBuffer);
    const zipEntries = zip.getEntries();

    if (zipEntries.length > config.maxZipEntries) {
      throw new Error(
        `Archive rejected: contains ${zipEntries.length} entries (limit: ${config.maxZipEntries}).`
      );
    }

    // Create isolated temporary staging directory under parent of destinationDir
    const parentDir = path.dirname(path.resolve(destinationDir));
    fs.mkdirSync(parentDir, { recursive: true });
    const stagingDir = path.join(parentDir, `.staging-${crypto.randomUUID()}`);
    fs.mkdirSync(stagingDir, { recursive: true });

    const extractedFiles: ExtractedFile[] = [];
    let totalExtractedBytes = 0;

    try {
      for (const entry of zipEntries) {
        if (entry.isDirectory) continue;

        // Reject Unix symlinks stored inside ZIP archives
        const unixMode = (entry.attr >>> 16) & SYMLINK_MODE_MASK;
        if (unixMode === SYMLINK_MODE_VALUE) {
          throw new Error(`Security Violation: Symlink entry rejected ('${entry.entryName}').`);
        }

        const unsafeReason = isUnsafeArchiveEntryPath(entry.entryName);
        if (unsafeReason) {
          throw new Error(`Security Violation: ${unsafeReason} ('${entry.entryName}').`);
        }

        // Check declared uncompressed size & compression ratio before decompressing
        const declaredSize = entry.header.size || 0;
        const compressedSize = Math.max(1, entry.header.compressedSize || 1);
        if (declaredSize > config.maxCompressionRatio * compressedSize && declaredSize > 1024 * 1024) {
          throw new Error(
            `Security Violation: Suspicious compression ratio in '${entry.entryName}' (possible zip bomb).`
          );
        }

        // GitHub zipballs prefix all paths with "owner-repo-sha/..."
        const fullEntryName = entry.entryName.replace(/\\/g, "/");
        const parts = fullEntryName.split("/");
        if (parts.length <= 1) continue;
        const relativePath = parts.slice(1).join("/");

        const relUnsafe = isUnsafeArchiveEntryPath(relativePath);
        if (relUnsafe) {
          throw new Error(`Security Violation: ${relUnsafe} ('${relativePath}').`);
        }

        const dirParts = relativePath.split("/");
        const filename = dirParts[dirParts.length - 1];
        const ext = path.extname(filename).toLowerCase();

        let isIgnored = false;
        for (const p of dirParts.slice(0, -1)) {
          if (IGNORED_DIRS.has(p) || p.startsWith(".")) {
            isIgnored = true;
            break;
          }
        }
        if (isIgnored || IGNORED_EXTS.has(ext) || filename.startsWith(".")) continue;

        // Strict path containment check (no prefix collision bug)
        const resolvedTarget = path.resolve(stagingDir, relativePath);
        if (!isPathStrictlyInside(stagingDir, resolvedTarget)) {
          throw new Error(
            `Security Violation: Zip Slip path traversal attempted in entry '${entry.entryName}'.`
          );
        }

        // Per-file uncompressed size limit
        if (declaredSize > config.maxSingleFileBytes) {
          continue;
        }

        const contentBuffer = entry.getData();
        if (contentBuffer.length > config.maxSingleFileBytes) {
          continue;
        }

        totalExtractedBytes += contentBuffer.length;
        if (totalExtractedBytes > config.maxExtractedSizeBytes) {
          throw new Error(
            `Archive rejected: total extracted size exceeded limit (${config.maxExtractedSizeBytes} bytes).`
          );
        }

        // Ensure file does not contain null bytes (binary check)
        if (contentBuffer.subarray(0, 1024).includes(0)) continue;

        const targetSubDir = path.dirname(resolvedTarget);
        if (!fs.existsSync(targetSubDir)) {
          fs.mkdirSync(targetSubDir, { recursive: true });
        }

        fs.writeFileSync(resolvedTarget, contentBuffer, { mode: 0o600 });

        extractedFiles.push({
          filePath: relativePath,
          content: contentBuffer.toString("utf-8"),
          sizeBytes: contentBuffer.length,
        });
      }

      // Atomically swap staging directory into final destination
      if (fs.existsSync(destinationDir)) {
        fs.rmSync(destinationDir, { recursive: true, force: true });
      }
      fs.renameSync(stagingDir, destinationDir);
      return extractedFiles;
    } catch (err) {
      // Clean up staging directory on any failure
      if (fs.existsSync(stagingDir)) {
        fs.rmSync(stagingDir, { recursive: true, force: true });
      }
      throw err;
    }
  }

  /**
   * Downloads a real GitHub repository zipball and extracts it safely.
   */
  static async downloadAndExtractFiles(
    owner: string,
    repo: string,
    branch: string = "main",
    destinationDir: string
  ): Promise<ExtractedFile[]> {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github.v3+json",
      "User-Agent": "RepoPilot-AI-Assistant",
    };
    if (config.githubToken) {
      headers["Authorization"] = `token ${config.githubToken}`;
    }

    const zipUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/zipball/${encodeURIComponent(branch)}`;
    const response = await axios.get(zipUrl, {
      headers,
      responseType: "arraybuffer",
      timeout: 30000,
      maxContentLength: config.maxZipDownloadBytes,
      maxBodyLength: config.maxZipDownloadBytes,
      maxRedirects: 5,
    });

    return this.extractZipBufferSandboxed(Buffer.from(response.data), destinationDir);
  }
}
