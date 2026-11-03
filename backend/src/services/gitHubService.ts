import axios from "axios";
import AdmZip from "adm-zip";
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
  ".git", "node_modules", "vendor", "__pycache__", ".venv", "venv", "dist", "build", "out", ".next"
]);

const IGNORED_EXTS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".ico", ".svg", ".exe", ".dll", ".zip", ".tar", ".gz",
  ".pdf", ".woff", ".woff2", ".ttf", ".mp4", ".mp3", ".lock"
]);

export class GitHubService {
  /**
   * Parses and validates a GitHub repository URL.
   */
  static parseRepoUrl(urlStr: string): RepoMetadata {
    const cleanUrl = urlStr.trim().replace(/\.git$/, "").replace(/\/$/, "");
    const match = cleanUrl.match(/^https?:\/\/github\.com\/([a-zA-Z0-9_\-\.]+)\/([a-zA-Z0-9_\-\.]+)$/);

    if (!match) {
      // Check for synthetic / local demo format "synthetic/mini-repo"
      const synthMatch = cleanUrl.match(/^([a-zA-Z0-9_\-]+)\/([a-zA-Z0-9_\-]+)$/);
      if (synthMatch) {
        return {
          owner: synthMatch[1],
          repo: synthMatch[2],
          fullName: `${synthMatch[1]}/${synthMatch[2]}`,
          defaultBranch: "main",
        };
      }
      throw new Error("Invalid GitHub repository URL. Expected format: https://github.com/owner/repository");
    }

    return {
      owner: match[1],
      repo: match[2],
      fullName: `${match[1]}/${match[2]}`,
      defaultBranch: "main",
    };
  }

  /**
   * Fetches repository metadata from GitHub REST API.
   */
  static async fetchRepoDetails(owner: string, repo: string): Promise<any> {
    try {
      const headers: Record<string, string> = {
        Accept: "application/vnd.github.v3+json",
        "User-Agent": "RepoPilot-AI-Assistant",
      };
      if (config.githubToken) {
        headers["Authorization"] = `token ${config.githubToken}`;
      }

      const response = await axios.get(`https://api.github.com/repos/${owner}/${repo}`, {
        headers,
        timeout: 10000,
      });
      return response.data;
    } catch (err: any) {
      if (err.response?.status === 404) {
        throw new Error(`GitHub repository '${owner}/${repo}' not found or is private.`);
      }
      if (err.response?.status === 403 && err.response?.headers["x-ratelimit-remaining"] === "0") {
        throw new Error("GitHub API rate limit exceeded. Set GITHUB_TOKEN in .env or try again later.");
      }
      // Return fallback for synthetic/offline repositories
      return {
        name: repo,
        full_name: `${owner}/${repo}`,
        default_branch: "main",
      };
    }
  }

  /**
   * Downloads repository zipball and extracts eligible source files.
   * Employs strict Zip Slip prevention checks.
   */
  static async downloadAndExtractFiles(
    owner: string,
    repo: string,
    branch: string = "main",
    destinationDir: string
  ): Promise<ExtractedFile[]> {
    // If importing synthetic sample repository, load directly from local sample-data/mini-repo
    if (owner === "synthetic" || repo === "mini-repo") {
      return this.loadLocalSampleRepo(destinationDir);
    }

    const headers: Record<string, string> = {
      Accept: "application/vnd.github.v3+json",
      "User-Agent": "RepoPilot-AI-Assistant",
    };
    if (config.githubToken) {
      headers["Authorization"] = `token ${config.githubToken}`;
    }

    const zipUrl = `https://api.github.com/repos/${owner}/${repo}/zipball/${branch}`;
    const response = await axios.get(zipUrl, {
      headers,
      responseType: "arraybuffer",
      timeout: 30000,
      maxContentLength: 50 * 1024 * 1024, // 50 MB max download
    });

    const zip = new AdmZip(Buffer.from(response.data));
    const zipEntries = zip.getEntries();

    if (!fs.existsSync(destinationDir)) {
      fs.mkdirSync(destinationDir, { recursive: true });
    }

    const extractedFiles: ExtractedFile[] = [];

    for (const entry of zipEntries) {
      if (entry.isDirectory) continue;

      // GitHub zipballs prefix all paths with "owner-repo-sha/..."
      const fullEntryName = entry.entryName.replace(/\\/g, "/");
      const parts = fullEntryName.split("/");
      if (parts.length <= 1) continue;
      const relativePath = parts.slice(1).join("/");

      // Check ignore rules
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

      // Zip Slip vulnerability protection: verify resolved path is within destinationDir
      const resolvedTarget = path.resolve(destinationDir, relativePath);
      if (!resolvedTarget.startsWith(path.resolve(destinationDir))) {
        throw new Error(`Security Violation: Zip Slip path traversal attempted in entry '${entry.entryName}'`);
      }

      const targetSubDir = path.dirname(resolvedTarget);
      if (!fs.existsSync(targetSubDir)) {
        fs.mkdirSync(targetSubDir, { recursive: true });
      }

      const contentBuffer = entry.getData();
      // Ensure file does not contain null bytes (binary check)
      if (contentBuffer.slice(0, 1024).includes(0)) continue;

      const content = contentBuffer.toString("utf-8");
      fs.writeFileSync(resolvedTarget, contentBuffer);

      extractedFiles.push({
        filePath: relativePath,
        content,
        sizeBytes: contentBuffer.length,
      });
    }

    return extractedFiles;
  }

  /**
   * Loads files directly from local sample-data/mini-repo for offline development & testing.
   */
  static loadLocalSampleRepo(destinationDir: string): ExtractedFile[] {
    const candidateDirs = [
      path.resolve(__dirname, "../../../sample-data/mini-repo"),
      path.resolve(process.cwd(), "sample-data/mini-repo"),
      path.resolve(process.cwd(), "../sample-data/mini-repo"),
    ];

    let sourceDir = "";
    for (const d of candidateDirs) {
      if (fs.existsSync(d)) {
        sourceDir = d;
        break;
      }
    }

    if (!sourceDir) {
      throw new Error("Sample repository directory not found on server.");
    }

    if (!fs.existsSync(destinationDir)) {
      fs.mkdirSync(destinationDir, { recursive: true });
    }

    const files: ExtractedFile[] = [];

    const walk = (currentDir: string) => {
      const items = fs.readdirSync(currentDir);
      for (const item of items) {
        const fullPath = path.join(currentDir, item);
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
          walk(fullPath);
        } else {
          const relPath = path.relative(sourceDir, fullPath).replace(/\\/g, "/");
          const ext = path.extname(item).toLowerCase();
          if (IGNORED_EXTS.has(ext)) continue;

          const content = fs.readFileSync(fullPath, "utf-8");
          const targetPath = path.join(destinationDir, relPath);
          const targetDir = path.dirname(targetPath);
          if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
          }
          fs.writeFileSync(targetPath, content, "utf-8");

          files.push({
            filePath: relPath,
            content,
            sizeBytes: stat.size,
          });
        }
      }
    };

    walk(sourceDir);
    return files;
  }
}
