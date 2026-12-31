import mongoose, { Document, Schema } from "mongoose";

export interface IEvaluationRun extends Document {
  userId: mongoose.Types.ObjectId;
  repoId: mongoose.Types.ObjectId;
  benchmarkName: string;
  totalQuestions: number;
  hits: number;
  recallAtK: number;
  meanReciprocalRank: number;
  durationMs: number;
  results: Array<{
    question_id: string;
    question: string;
    target_file: string;
    target_function: string;
    retrieved_top_file?: string;
    is_hit: boolean;
    reciprocal_rank: number;
    keywords_matched: string[];
    score: number;
  }>;
  createdAt: Date;
}

const EvaluationRunSchema = new Schema<IEvaluationRun>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    repoId: { type: Schema.Types.ObjectId, ref: "Repository", required: true, index: true },
    benchmarkName: { type: String, required: true },
    totalQuestions: { type: Number, required: true },
    hits: { type: Number, required: true },
    recallAtK: { type: Number, required: true },
    meanReciprocalRank: { type: Number, required: true },
    durationMs: { type: Number, default: 0 },
    results: [{ type: Schema.Types.Mixed }],
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const EvaluationRun = mongoose.model<IEvaluationRun>("EvaluationRun", EvaluationRunSchema);
