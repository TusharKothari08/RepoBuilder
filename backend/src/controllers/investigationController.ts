import { Response } from "express";
import { AuthRequest } from "../middleware/authGuard";
import { Investigation } from "../models/Investigation";
import { AIServiceClient } from "../services/aiServiceClient";
import { config } from "../config/env";
import { logger } from "../utils/logger";
import mongoose from "mongoose";

function serverErrorMessage(err: any, fallback: string): string {
  return config.isProduction ? fallback : err?.message || fallback;
}

export class InvestigationController {
  static async investigateLog(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repo = (req as any).repository;
      const { logContent, fileName, contextNote } = req.body;

      if (!logContent || !logContent.trim()) {
        res.status(400).json({
          success: false,
          error: { message: "Log content cannot be empty.", code: "LOG_CONTENT_REQUIRED" },
        });
        return;
      }

      // Max size limit: 5 MB text
      if (logContent.length > 5 * 1024 * 1024) {
        res.status(413).json({
          success: false,
          error: { message: "Log content exceeds maximum allowed size of 5 MB.", code: "PAYLOAD_TOO_LARGE" },
        });
        return;
      }

      const aiResponse = await AIServiceClient.investigateLog(
        {
          repo_id: repo._id.toString(),
          log_content: logContent,
          context_note: contextNote,
        },
        req.requestId
      );

      // Map parsed stack traces
      const parsedStackTraces = (aiResponse.parsed_stack_traces || []).map((st: any) => ({
        filePath: st.file_path,
        lineNumber: st.line_number,
        functionName: st.function_name,
        matchedInRepo: st.matched_in_repo || false,
      }));

      // Map hypotheses
      const hypotheses = (aiResponse.hypotheses || []).map((h: any) => ({
        hypothesisId: h.hypothesis_id,
        title: h.title,
        probability: h.probability,
        explanation: h.explanation,
        supportingEvidence: h.supporting_evidence || [],
        affectedFiles: h.affected_files || [],
        suggestedFix: h.suggested_fix,
      }));

      // Persist investigation report
      const investigation = await Investigation.create({
        userId: req.user?.id,
        repoId: repo._id,
        logFileName: fileName || "application.log",
        totalLogLines: aiResponse.total_log_lines,
        errorCount: aiResponse.error_count,
        warningCount: aiResponse.warning_count,
        criticalErrors: aiResponse.critical_errors,
        parsedStackTraces,
        hypotheses,
        reportSections: aiResponse.report_sections,
        analysisLatencyMs: aiResponse.analysis_latency_ms,
      });

      res.status(200).json({
        success: true,
        data: investigation,
      });
    } catch (err: any) {
      logger.error({ err, requestId: req.requestId }, "Log investigation failed");
      res.status(500).json({
        success: false,
        error: { message: serverErrorMessage(err, "Failed to analyze log file."), code: "INVESTIGATION_ERROR" },
      });
    }
  }

  static async listInvestigations(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repo = (req as any).repository;
      const investigations = await Investigation.find({
        repoId: repo._id,
        userId: req.user?.id,
      }).sort({ createdAt: -1 });

      res.status(200).json({
        success: true,
        data: investigations,
      });
    } catch (err: any) {
      logger.error({ err, requestId: req.requestId }, "Failed to list investigations");
      res.status(500).json({
        success: false,
        error: { message: serverErrorMessage(err, "Failed to list investigations."), code: "LIST_ERROR" },
      });
    }
  }

  static async getInvestigation(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { investigationId } = req.params;

      if (!mongoose.Types.ObjectId.isValid(investigationId)) {
        res.status(400).json({
          success: false,
          error: { message: "Invalid investigation ID.", code: "INVALID_ID" },
        });
        return;
      }

      const investigation = await Investigation.findOne({
        _id: investigationId,
        userId: req.user?.id,
      });

      if (!investigation) {
        res.status(404).json({
          success: false,
          error: { message: "Investigation report not found.", code: "NOT_FOUND" },
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: investigation,
      });
    } catch (err: any) {
      logger.error({ err, requestId: req.requestId }, "Failed to fetch investigation");
      res.status(500).json({
        success: false,
        error: { message: serverErrorMessage(err, "Failed to fetch investigation report."), code: "FETCH_ERROR" },
      });
    }
  }
}
