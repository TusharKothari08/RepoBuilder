import AdmZip from "adm-zip";
import fs from "fs";
import os from "os";
import path from "path";
import {
  GitHubService,
  isPathStrictlyInside,
  isUnsafeArchiveEntryPath,
} from "../src/services/gitHubService";

describe("GitHub Service & Sandboxed ZIP Extraction", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "repopilot-zip-test-"));
  });

  afterEach(() => {
    if (fs.existsSync(tmpDir)) {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("rejects synthetic/non-GitHub repository URLs", () => {
    expect(() => GitHubService.parseRepoUrl("synthetic/mini-repo")).toThrow(
      "Invalid GitHub repository URL"
    );
    expect(() => GitHubService.parseRepoUrl("https://evil.example/a/b")).toThrow(
      "Invalid GitHub repository URL"
    );
  });

  it("prevents prefix-collision path traversal bug", () => {
    expect(isPathStrictlyInside("/tmp/repos/abc", "/tmp/repos/abcdef/secret")).toBe(false);
    expect(isPathStrictlyInside("/tmp/repos/abc", "/tmp/repos/abc/src/index.ts")).toBe(true);
    expect(isPathStrictlyInside("/tmp/repos/abc", "/tmp/repos/abc/../other")).toBe(false);
  });

  it("rejects unsafe archive entry paths", () => {
    expect(isUnsafeArchiveEntryPath("../escape.txt")).not.toBeNull();
    expect(isUnsafeArchiveEntryPath("/etc/passwd")).not.toBeNull();
    expect(isUnsafeArchiveEntryPath("C:\\Windows\\system32\\cmd.exe")).not.toBeNull();
    expect(isUnsafeArchiveEntryPath("src/bad\0name.js")).not.toBeNull();
    expect(isUnsafeArchiveEntryPath("owner-repo-sha/src/app.ts")).toBeNull();
  });

  it("extracts legitimate zipball entries safely", () => {
    const zip = new AdmZip();
    zip.addFile("owner-repo-abc123/src/index.ts", Buffer.from("export const ok = true;\n"));
    zip.addFile("owner-repo-abc123/README.md", Buffer.from("# Hello\n"));
    const dest = path.join(tmpDir, "extracted");

    const files = GitHubService.extractZipBufferSandboxed(zip.toBuffer(), dest);
    expect(files.length).toBe(2);
    expect(fs.existsSync(path.join(dest, "src/index.ts"))).toBe(true);
  });

  it("rejects Zip Slip entries", () => {
    // Build a raw ZIP buffer containing an un-normalized traversal entry name
    const placeholder = "owner-repo-abc123/AAAAAApwned.txt";
    const malicious = "owner-repo-abc123/../../pwned.txt";
    expect(placeholder.length).toBe(malicious.length);

    const zip = new AdmZip();
    zip.addFile(placeholder, Buffer.from("boom"));
    const rawBuf = Buffer.from(zip.toBuffer());
    const replaced = Buffer.from(rawBuf.toString("binary").split(placeholder).join(malicious), "binary");
    const dest = path.join(tmpDir, "extracted");

    expect(() => GitHubService.extractZipBufferSandboxed(replaced, dest)).toThrow(
      /Security Violation/
    );
  });

  it("rejects symlink entries inside ZIP archives", () => {
    const zip = new AdmZip();
    zip.addFile("owner-repo-abc123/link.txt", Buffer.from("/etc/passwd"));
    const entry = zip.getEntries()[0];
    // Set Unix symlink mode bits (0o120777) in upper 16 bits of external attributes
    entry.attr = (0o120777 << 16) >>> 0;
    const dest = path.join(tmpDir, "extracted");

    expect(() => GitHubService.extractZipBufferSandboxed(zip.toBuffer(), dest)).toThrow(
      /Symlink entry rejected/
    );
  });

  it("rejects non-ZIP buffers", () => {
    const dest = path.join(tmpDir, "extracted");
    expect(() =>
      GitHubService.extractZipBufferSandboxed(Buffer.from("not a zip"), dest)
    ).toThrow(/missing ZIP magic header/);
  });
});
