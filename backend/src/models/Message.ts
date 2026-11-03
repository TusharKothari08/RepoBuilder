import mongoose, { Document, Schema } from "mongoose";

export interface ICitation {
  filePath: string;
  startLine: number;
  endLine: number;
  snippet: string;
}

export interface IRetrievedChunk {
  chunkId: string;
  filePath: string;
  startLine: number;
  endLine: number;
  combinedScore: number;
}

export interface IMessage extends Document {
  conversationId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  sender: "user" | "assistant";
  content: string;
  citations: ICitation[];
  retrievedChunks: IRetrievedChunk[];
  modelUsed?: string;
  latencyMs?: number;
  confidenceScore?: number;
  createdAt: Date;
}

const MessageSchema = new Schema<IMessage>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: "Conversation", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    sender: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
    citations: [
      {
        filePath: { type: String, required: true },
        startLine: { type: Number, required: true },
        endLine: { type: Number, required: true },
        snippet: { type: String, default: "" },
      },
    ],
    retrievedChunks: [
      {
        chunkId: { type: String },
        filePath: { type: String },
        startLine: { type: Number },
        endLine: { type: Number },
        combinedScore: { type: Number },
      },
    ],
    modelUsed: { type: String },
    latencyMs: { type: Number },
    confidenceScore: { type: Number },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const Message = mongoose.model<IMessage>("Message", MessageSchema);
