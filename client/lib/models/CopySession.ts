import mongoose, { Schema, Document, Model } from "mongoose";

export interface CopySessionDoc extends Document {
  userId?: string; // optional link to users collection
  user_email: string;
  user_proxy_address: string;
  trader_proxy_address: string;
  max_investment: number;
  private_key_hash: string;
  status: "active" | "stopped";
  created_at: Date;
  stopped_at?: Date | null;
  performance_metrics?: Record<string, any>;
}

const CopySessionSchema = new Schema<CopySessionDoc>(
  {
    userId: { type: String, required: false },
    user_email: { type: String, required: true, index: true },
    user_proxy_address: { type: String, required: true, index: true },
    trader_proxy_address: { type: String, required: true, index: true },
    max_investment: { type: Number, required: true },
    private_key_hash: { type: String, required: true },
    status: {
      type: String,
      enum: ["active", "stopped"],
      default: "active",
      index: true,
    },
    created_at: { type: Date, default: Date.now },
    stopped_at: { type: Date, default: null },
    performance_metrics: { type: Schema.Types.Mixed, required: false },
  },
  { collection: "copy_sessions" }
);

// Helpful compound index for enforcing one active session per (user, trader)
CopySessionSchema.index(
  { user_proxy_address: 1, trader_proxy_address: 1, status: 1 },
  { name: "unique_active_by_user_trader", unique: false }
);

export const CopySession: Model<CopySessionDoc> =
  (mongoose.models.CopySession as Model<CopySessionDoc>) ||
  mongoose.model<CopySessionDoc>("CopySession", CopySessionSchema);
