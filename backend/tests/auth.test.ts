import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { GitHubService } from "../src/services/gitHubService";

describe("Backend Auth & Utility Tests", () => {
  const secretKey = "test-jwt-secret-key-for-unit-testing";

  it("should hash and verify passwords correctly", async () => {
    const rawPassword = "StrongDevPassword123!";
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(rawPassword, salt);

    expect(hash).not.toEqual(rawPassword);
    const isMatch = await bcrypt.compare(rawPassword, hash);
    expect(isMatch).toBe(true);

    const isWrongMatch = await bcrypt.compare("WrongPassword", hash);
    expect(isWrongMatch).toBe(false);
  });

  it("should sign and verify JWT tokens with user payload", () => {
    const userPayload = {
      id: "660c1d2e3f4a5b6c7d8e9f01",
      username: "alice_dev",
      email: "alice@example.com",
      role: "developer",
    };

    const token = jwt.sign(userPayload, secretKey, { expiresIn: "1h" });
    expect(typeof token).toBe("string");

    const decoded = jwt.verify(token, secretKey) as typeof userPayload;
    expect(decoded.id).toBe(userPayload.id);
    expect(decoded.username).toBe(userPayload.username);
    expect(decoded.email).toBe(userPayload.email);
  });

  it("should reject tampered or invalid JWT tokens", () => {
    const token = jwt.sign({ id: "user_1" }, secretKey, { expiresIn: "1h" });
    const tampered = token.slice(0, -5) + "abcde";

    expect(() => {
      jwt.verify(tampered, secretKey);
    }).toThrow();
  });

  it("should parse and validate standard GitHub URLs correctly", () => {
    const parsed = GitHubService.parseRepoUrl("https://github.com/facebook/react");
    expect(parsed.owner).toBe("facebook");
    expect(parsed.repo).toBe("react");
    expect(parsed.fullName).toBe("facebook/react");
    expect(parsed.defaultBranch).toBe("main");
  });

  it("should reject invalid repository URLs", () => {
    expect(() => {
      GitHubService.parseRepoUrl("https://invalid-site.com/something");
    }).toThrow("Invalid GitHub repository URL");
  });
});
