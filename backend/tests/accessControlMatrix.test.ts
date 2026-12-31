import request from "supertest";
import mongoose from "mongoose";
import { app } from "../src/index";
import { Repository } from "../src/models/Repository";
import { Conversation } from "../src/models/Conversation";
import { Investigation } from "../src/models/Investigation";
import { RevokedAccessToken } from "../src/models/RevokedAccessToken";
import { RefreshToken } from "../src/models/RefreshToken";
import { TokenService } from "../src/services/tokenService";
import { config } from "../src/config/env";
import jwt from "jsonwebtoken";

jest.mock("../src/models/Repository");
jest.mock("../src/models/Conversation");
jest.mock("../src/models/Investigation");
jest.mock("../src/models/RevokedAccessToken");
jest.mock("../src/models/RefreshToken");

describe("Automated Access-Control & Auth Security Matrix", () => {
  const ownerId = new mongoose.Types.ObjectId("660c1d2e3f4a5b6c7d8e9f01").toString();
  const attackerId = new mongoose.Types.ObjectId("660c1d2e3f4a5b6c7d8e9f99").toString();
  const adminId = new mongoose.Types.ObjectId("660c1d2e3f4a5b6c7d8e9faa").toString();
  const repoId = new mongoose.Types.ObjectId("660c1d2e3f4a5b6c7d8e9f05").toString();
  const convId = new mongoose.Types.ObjectId("660c1d2e3f4a5b6c7d8e9f08").toString();

  const makeAccess = (id: string, role = "developer") =>
    TokenService.signAccessToken({
      id,
      username: "user",
      email: "user@example.com",
      role,
    }).token;

  beforeEach(() => {
    jest.clearAllMocks();
    (RevokedAccessToken.findOne as jest.Mock).mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    });
    (Repository.findById as jest.Mock).mockResolvedValue({
      _id: new mongoose.Types.ObjectId(repoId),
      userId: new mongoose.Types.ObjectId(ownerId),
      name: "private-repo",
      fullName: "owner/private-repo",
      status: "COMPLETED",
    });
  });

  it("rejects unauthenticated requests to all protected endpoints with 401", async () => {
    const endpoints: Array<["get" | "post" | "delete", string]> = [
      ["get", "/api/repositories"],
      ["get", `/api/repositories/${repoId}`],
      ["get", `/api/repositories/${repoId}/tree`],
      ["get", `/api/repositories/${repoId}/file?path=README.md`],
      ["get", `/api/repositories/${repoId}/architecture`],
      ["get", `/api/repositories/${repoId}/security`],
      ["post", `/api/repositories/${repoId}/impact`],
      ["post", `/api/repositories/${repoId}/evaluate`],
      ["delete", `/api/repositories/${repoId}`],
      ["post", "/api/chat/ask"],
      ["post", "/api/investigations/analyze"],
    ];

    for (const [method, url] of endpoints) {
      const res = await request(app)[method](url);
      expect(res.status).toBe(401);
    }
  });

  it("rejects refresh tokens presented as access tokens", async () => {
    const refreshLike = jwt.sign(
      { id: ownerId, username: "u", email: "u@e.com", role: "developer", jti: "j1", familyId: "f1", type: "refresh" },
      config.jwtRefreshSecret,
      { expiresIn: "7d", issuer: "repopilot-ai", audience: "repopilot-refresh" }
    );
    const res = await request(app)
      .get("/api/repositories")
      .set("Authorization", `Bearer ${refreshLike}`);
    expect(res.status).toBe(401);
  });

  it("rejects revoked access tokens", async () => {
    const token = makeAccess(ownerId);
    (RevokedAccessToken.findOne as jest.Mock).mockReturnValue({
      lean: jest.fn().mockResolvedValue({ jti: "revoked" }),
    });
    const res = await request(app)
      .get("/api/repositories")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("AUTH_TOKEN_REVOKED");
  });

  it("blocks cross-user access across repo endpoints with 403", async () => {
    const attackerToken = makeAccess(attackerId);
    const routes: Array<["get" | "post" | "delete", string]> = [
      ["get", `/api/repositories/${repoId}`],
      ["get", `/api/repositories/${repoId}/status`],
      ["get", `/api/repositories/${repoId}/tree`],
      ["get", `/api/repositories/${repoId}/file?path=src/index.ts`],
      ["get", `/api/repositories/${repoId}/architecture`],
      ["get", `/api/repositories/${repoId}/security`],
      ["post", `/api/repositories/${repoId}/impact`],
      ["post", `/api/repositories/${repoId}/evaluate`],
      ["post", `/api/repositories/${repoId}/retry`],
      ["delete", `/api/repositories/${repoId}`],
    ];

    for (const [method, url] of routes) {
      const res = await request(app)[method](url).set("Authorization", `Bearer ${attackerToken}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("ACCESS_DENIED");
    }
  });

  it("allows owner and admin access to repo metadata", async () => {
    const ownerRes = await request(app)
      .get(`/api/repositories/${repoId}`)
      .set("Authorization", `Bearer ${makeAccess(ownerId)}`);
    expect(ownerRes.status).toBe(200);

    const adminRes = await request(app)
      .get(`/api/repositories/${repoId}`)
      .set("Authorization", `Bearer ${makeAccess(adminId, "admin")}`);
    expect(adminRes.status).toBe(200);
  });

  it("prevents conversation IDOR in POST /api/chat/ask", async () => {
    (Conversation.findOne as jest.Mock).mockResolvedValue(null);
    const res = await request(app)
      .post("/api/chat/ask")
      .set("Authorization", `Bearer ${makeAccess(ownerId)}`)
      .send({ repoId, question: "Explain auth", conversationId: convId });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("CONVERSATION_NOT_FOUND");
  });

  it("blocks path traversal on file read endpoint with 403", async () => {
    const res = await request(app)
      .get(`/api/repositories/${repoId}/file?path=../../etc/passwd`)
      .set("Authorization", `Bearer ${makeAccess(ownerId)}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN_PATH");
  });

  it("blocks access to another user's investigation record", async () => {
    (Investigation.findOne as jest.Mock).mockResolvedValue(null);
    const invId = new mongoose.Types.ObjectId().toString();
    const res = await request(app)
      .get(`/api/investigations/${invId}`)
      .set("Authorization", `Bearer ${makeAccess(attackerId)}`);
    expect(res.status).toBe(404);
  });

  it("detects refresh token reuse and revokes token family", async () => {
    const refreshToken = jwt.sign(
      {
        id: ownerId,
        username: "owner",
        email: "o@e.com",
        role: "developer",
        jti: "used-jti",
        familyId: "fam-1",
        type: "refresh",
      },
      config.jwtRefreshSecret,
      { expiresIn: "7d", issuer: "repopilot-ai", audience: "repopilot-refresh" }
    );

    (RefreshToken.findOne as jest.Mock).mockResolvedValue({
      jti: "used-jti",
      familyId: "fam-1",
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
    });
    (RefreshToken.updateMany as jest.Mock).mockResolvedValue({ modifiedCount: 2 });

    const res = await request(app).post("/api/auth/refresh").send({ refreshToken });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("TOKEN_REUSE_DETECTED");
    expect(RefreshToken.updateMany).toHaveBeenCalledWith(
      { familyId: "fam-1", revokedAt: { $exists: false } },
      expect.any(Object)
    );
  });
});
