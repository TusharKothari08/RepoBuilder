import mongoose, { Document, Schema } from "mongoose";

export interface IRepository extends Document {
  userId: mongoose.Types.ObjectId;
  name: string;
  fullName: string;
  url: string;
  branch: string;
  commitSha: string;
  status: "QUEUED" | "DOWNLOADING" | "INDEXING" | "COMPLETED" | "FAILED";
  totalFiles: number;
  totalChunks: number;
  errorMessage?: string;
  localPath?: string;
  ingestionJobId?: string;
  ingestionProgress?: number;
  indexedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const RepositorySchema = new Schema<IRepository>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true },
    fullName: { type: String, required: true },
    url: { type: String, required: true },
    branch: { type: String, default: "main" },
    commitSha: { type: String, default: "HEAD" },
    status: {
      type: String,
      enum: ["QUEUED", "DOWNLOADING", "INDEXING", "COMPLETED", "FAILED"],
      default: "QUEUED",
      index: true,
    },
    totalFiles: { type: Number, default: 0 },
    totalChunks: { type: Number, default: 0 },
    errorMessage: { type: String },
    localPath: { type: String },
    ingestionJobId: { type: String },
    ingestionProgress: { type: Number, default: 0 },
    indexedAt: { type: Date },
  },
  { timestamps: true }
);

RepositorySchema.index({ userId: 1, fullName: 1 }, { unique: true });

export const Repository = mongoose.model<IRepository>("Repository", RepositorySchema);
