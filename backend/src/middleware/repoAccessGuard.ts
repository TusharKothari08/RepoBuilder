import { Response, NextFunction } from "express";
import { AuthRequest } from "./authGuard";
import { Repository } from "../models/Repository";
import mongoose from "mongoose";

export const repoAccessGuard = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const repoId = req.params.repoId || req.body.repoId || req.query.repoId;

    if (!repoId) {
      res.status(400).json({
        success: false,
        error: { message: "Repository ID is required.", code: "REPO_ID_REQUIRED" },
      });
      return;
    }

    if (!mongoose.Types.ObjectId.isValid(repoId)) {
      res.status(400).json({
        success: false,
        error: { message: "Invalid repository ID format.", code: "INVALID_ID_FORMAT" },
      });
      return;
    }

    const repo = await Repository.findById(repoId);
    if (!repo) {
      res.status(404).json({
        success: false,
        error: { message: "Repository not found.", code: "REPO_NOT_FOUND" },
      });
      return;
    }

    // Check ownership boundary
    if (repo.userId.toString() !== req.user?.id && req.user?.role !== "admin") {
      res.status(403).json({
        success: false,
        error: {
          message: "Forbidden. You do not have permission to access this repository.",
          code: "ACCESS_DENIED",
        },
      });
      return;
    }

    // Attach repo to request for downstream handlers
    (req as any).repository = repo;
    next();
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: { message: err.message || "Authorization check failed", code: "AUTH_CHECK_ERROR" },
    });
  }
};
