import { Response } from "express";
import { AuthRequest } from "../middleware/authGuard";
import { Conversation } from "../models/Conversation";
import { Message } from "../models/Message";
import { AIServiceClient } from "../services/aiServiceClient";
import { config } from "../config/env";
import { logger } from "../utils/logger";
import mongoose from "mongoose";

function serverErrorMessage(err: any, fallback: string): string {
  return config.isProduction ? fallback : err?.message || fallback;
}

export class ChatController {
  static async listConversations(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repo = (req as any).repository;
      const conversations = await Conversation.find({
        repoId: repo._id,
        userId: req.user?.id,
      }).sort({ updatedAt: -1 });

      res.status(200).json({
        success: true,
        data: conversations,
      });
    } catch (err: any) {
      logger.error({ err, requestId: req.requestId }, "Failed to list conversations");
      res.status(500).json({
        success: false,
        error: { message: serverErrorMessage(err, "Failed to list conversations."), code: "CONVERSATIONS_LIST_ERROR" },
      });
    }
  }

  static async createConversation(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repo = (req as any).repository;
      const { title } = req.body;

      const conversation = await Conversation.create({
        repoId: repo._id,
        userId: req.user?.id,
        title: title || "New Codebase Discussion",
      });

      res.status(201).json({
        success: true,
        data: conversation,
      });
    } catch (err: any) {
      logger.error({ err, requestId: req.requestId }, "Failed to create conversation");
      res.status(500).json({
        success: false,
        error: { message: serverErrorMessage(err, "Failed to create conversation."), code: "CONVERSATION_CREATE_ERROR" },
      });
    }
  }

  static async getMessages(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { conversationId } = req.params;

      if (!mongoose.Types.ObjectId.isValid(conversationId)) {
        res.status(400).json({
          success: false,
          error: { message: "Invalid conversation ID format.", code: "INVALID_ID" },
        });
        return;
      }

      const conversation = await Conversation.findOne({
        _id: conversationId,
        userId: req.user?.id,
      });

      if (!conversation) {
        res.status(404).json({
          success: false,
          error: { message: "Conversation not found.", code: "CONVERSATION_NOT_FOUND" },
        });
        return;
      }

      const messages = await Message.find({ conversationId }).sort({ createdAt: 1 });

      res.status(200).json({
        success: true,
        data: messages,
      });
    } catch (err: any) {
      logger.error({ err, requestId: req.requestId }, "Failed to fetch messages");
      res.status(500).json({
        success: false,
        error: { message: serverErrorMessage(err, "Failed to fetch messages."), code: "MESSAGES_FETCH_ERROR" },
      });
    }
  }

  static async askQuestion(req: AuthRequest, res: Response): Promise<void> {
    try {
      const repo = (req as any).repository;
      const { question, conversationId } = req.body;

      if (!question || !question.trim()) {
        res.status(400).json({
          success: false,
          error: { message: "Question cannot be empty.", code: "QUESTION_REQUIRED" },
        });
        return;
      }

      if (repo.status !== "COMPLETED") {
        res.status(400).json({
          success: false,
          error: {
            message: `Repository is currently in status '${repo.status}'. Please wait for indexing to complete before asking questions.`,
            code: "REPO_NOT_INDEXED",
          },
        });
        return;
      }

      let convId = conversationId;
      if (convId) {
        if (!mongoose.Types.ObjectId.isValid(convId)) {
          res.status(400).json({
            success: false,
            error: { message: "Invalid conversation ID format.", code: "INVALID_CONVERSATION_ID" },
          });
          return;
        }
        const existingConv = await Conversation.findOne({
          _id: convId,
          userId: req.user?.id,
          repoId: repo._id,
        });
        if (!existingConv) {
          res.status(404).json({
            success: false,
            error: {
              message: "Conversation not found for this user and repository.",
              code: "CONVERSATION_NOT_FOUND",
            },
          });
          return;
        }
      } else {
        // Create auto conversation scoped to authenticated user & repo
        const autoConv = await Conversation.create({
          repoId: repo._id,
          userId: req.user?.id,
          title: question.slice(0, 45) + (question.length > 45 ? "..." : ""),
        });
        convId = autoConv._id.toString();
      }

      // Fetch prior conversation history BEFORE persisting the new question to avoid duplicating it in the LLM prompt
      const recentMessages = await Message.find({ conversationId: convId })
        .sort({ createdAt: -1 })
        .limit(6);

      const conversationHistory = recentMessages
        .reverse()
        .map((m) => ({ role: m.sender, content: m.content }));

      // Save user question message
      const userMessage = await Message.create({
        conversationId: convId,
        userId: req.user?.id,
        sender: "user",
        content: question,
        citations: [],
        retrievedChunks: [],
      });

      // Call AI Service
      const aiResponse = await AIServiceClient.askRAG(
        {
          repo_id: repo._id.toString(),
          query: question,
          top_k: 6,
          conversation_history: conversationHistory,
        },
        req.requestId
      );

      // Map citations
      const citations = (aiResponse.citations || []).map((c: any) => ({
        filePath: c.file_path,
        startLine: c.start_line,
        endLine: c.end_line,
        snippet: c.snippet || "",
      }));

      // Map retrieved chunks
      const retrievedChunks = (aiResponse.retrieved_chunks || []).map((ch: any) => ({
        chunkId: ch.chunk_id,
        filePath: ch.file_path,
        startLine: ch.start_line,
        endLine: ch.end_line,
        combinedScore: ch.combined_score,
      }));

      // Save assistant message
      const assistantMessage = await Message.create({
        conversationId: convId,
        userId: req.user?.id,
        sender: "assistant",
        content: aiResponse.answer,
        citations,
        retrievedChunks,
        modelUsed: aiResponse.model_used,
        latencyMs: aiResponse.latency_ms,
        confidenceScore: aiResponse.confidence_score,
      });

      // Update conversation title if first interaction
      await Conversation.findByIdAndUpdate(convId, {
        updatedAt: new Date(),
      });

      res.status(200).json({
        success: true,
        data: {
          conversationId: convId,
          userMessage,
          assistantMessage,
        },
      });
    } catch (err: any) {
      logger.error({ err, requestId: req.requestId }, "RAG question answering failed");
      res.status(500).json({
        success: false,
        error: { message: serverErrorMessage(err, "Failed to generate answer."), code: "RAG_ERROR" },
      });
    }
  }
}
