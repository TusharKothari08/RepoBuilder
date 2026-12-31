import mongoose, { Document, Schema } from "mongoose";

export interface IRevokedAccessToken extends Document {
  jti: string;
  userId: mongoose.Types.ObjectId;
  expiresAt: Date;
  reason?: string;
  createdAt: Date;
}

const RevokedAccessTokenSchema = new Schema<IRevokedAccessToken>(
  {
    jti: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    expiresAt: { type: Date, required: true },
    reason: { type: String, default: "logout" },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

RevokedAccessTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RevokedAccessToken = mongoose.model<IRevokedAccessToken>(
  "RevokedAccessToken",
  RevokedAccessTokenSchema
);
