import mongoose, { Document, Schema } from "mongoose";

export interface IInvestigation extends Document {
  userId: mongoose.Types.ObjectId;
  repoId: mongoose.Types.ObjectId;
  logFileName: string;
  totalLogLines: number;
  errorCount: number;
  warningCount: number;
  criticalErrors: string[];
  parsedStackTraces: Array<{
    filePath: string;
    lineNumber: number;
    functionName?: string;
    matchedInRepo: boolean;
  }>;
  hypotheses: Array<{
    hypothesisId: string;
    title: string;
    probability: string;
    explanation: string;
    supportingEvidence: string[];
    affectedFiles: string[];
    suggestedFix: string;
  }>;
  reportSections: Record<string, any>;
  analysisLatencyMs: number;
  createdAt: Date;
}

const InvestigationSchema = new Schema<IInvestigation>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    repoId: { type: Schema.Types.ObjectId, ref: "Repository", required: true, index: true },
    logFileName: { type: String, required: true },
    totalLogLines: { type: Number, default: 0 },
    errorCount: { type: Number, default: 0 },
    warningCount: { type: Number, default: 0 },
    criticalErrors: [{ type: String }],
    parsedStackTraces: [
      {
        filePath: { type: String },
        lineNumber: { type: Number },
        functionName: { type: String },
        matchedInRepo: { type: Boolean, default: false },
      },
    ],
    hypotheses: [
      {
        hypothesisId: { type: String },
        title: { type: String },
        probability: { type: String },
        explanation: { type: String },
        supportingEvidence: [{ type: String }],
        affectedFiles: [{ type: String }],
        suggestedFix: { type: String },
      },
    ],
    reportSections: { type: Schema.Types.Mixed },
    analysisLatencyMs: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Investigation = mongoose.model<IInvestigation>("Investigation", InvestigationSchema);
