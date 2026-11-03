import { repoAccessGuard } from "../src/middleware/repoAccessGuard";
import { Repository } from "../src/models/Repository";
import mongoose from "mongoose";

// Mock Repository findById
jest.mock("../src/models/Repository");

describe("Project-Level Access Control Guard Tests", () => {
  it("should return 400 if repository ID is missing", async () => {
    const req: any = { params: {}, body: {}, query: {}, user: { id: "user_1" } };
    const res: any = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const next = jest.fn();

    await repoAccessGuard(req, res, next);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ code: "REPO_ID_REQUIRED" }),
      })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it("should return 403 Forbidden when user attempts to access another user's repo", async () => {
    const repoOwnerId = new mongoose.Types.ObjectId("660c1d2e3f4a5b6c7d8e9f01");
    const attackerId = "660c1d2e3f4a5b6c7d8e9f99"; // Different user

    const mockRepo = {
      _id: new mongoose.Types.ObjectId("660c1d2e3f4a5b6c7d8e9f05"),
      userId: repoOwnerId,
      name: "private-repo",
    };

    (Repository.findById as jest.Mock).mockResolvedValue(mockRepo);

    const req: any = {
      params: { repoId: mockRepo._id.toString() },
      body: {},
      query: {},
      user: { id: attackerId, role: "developer" },
    };
    const res: any = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const next = jest.fn();

    await repoAccessGuard(req, res, next);
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({ code: "ACCESS_DENIED" }),
      })
    );
    expect(next).not.toHaveBeenCalled();
  });

  it("should allow access when user matches repository owner", async () => {
    const userId = "660c1d2e3f4a5b6c7d8e9f01";
    const mockRepo = {
      _id: new mongoose.Types.ObjectId("660c1d2e3f4a5b6c7d8e9f05"),
      userId: new mongoose.Types.ObjectId(userId),
      name: "my-repo",
    };

    (Repository.findById as jest.Mock).mockResolvedValue(mockRepo);

    const req: any = {
      params: { repoId: mockRepo._id.toString() },
      body: {},
      query: {},
      user: { id: userId, role: "developer" },
    };
    const res: any = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const next = jest.fn();

    await repoAccessGuard(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(req.repository).toEqual(mockRepo);
  });
});
