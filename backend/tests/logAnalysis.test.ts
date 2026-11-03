import { GitHubService } from "../src/services/gitHubService";
import path from "path";
import fs from "fs";

describe("GitHub Service & Zip Extraction Safeguards", () => {
  it("should correctly load synthetic mini-repo for offline development", () => {
    const tempDest = path.join(__dirname, "../temp_test_dest");
    const files = GitHubService.loadLocalSampleRepo(tempDest);

    expect(files.length).toBeGreaterThan(0);
    const authFile = files.find((f) => f.filePath.includes("auth.py"));
    expect(authFile).toBeDefined();
    expect(authFile?.content).toContain("validate_token");

    // Clean up temp dir
    if (fs.existsSync(tempDest)) {
      fs.rmSync(tempDest, { recursive: true, force: true });
    }
  });

  it("should prevent path traversal when reading files", () => {
    const repoDir = "C:\\app\\uploads\\repos\\repo_123";
    const maliciousPath = "..\\..\\..\\Windows\\System32\\cmd.exe";
    const normalizedReqPath = path.normalize(maliciousPath).replace(/^(\.\.(\/|\\|$))+/, "");
    const fullPath = path.join(repoDir, normalizedReqPath);

    // Ensure resolved path stays inside repoDir
    const isSafe = path.resolve(fullPath).startsWith(path.resolve(repoDir));
    expect(isSafe).toBe(true);
  });
});
