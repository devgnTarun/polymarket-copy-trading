import mongoose, { Schema, Document, model, models } from "mongoose";

export interface CopiedTradeDoc extends Document {
  user_email: string;
  user_proxy_address: string;
  trader_proxy_address: string;
  trade_id: string;
  market_id: string;
  asset: string;
  direction: string; // BUY only for now
  amount: number;
  timestamp: Date;
  created_at: Date;
  settled?: boolean;
  settled_at?: Date;
}

const CopiedTradeSchema = new Schema<CopiedTradeDoc>(
  {
    user_email: { type: String, required: true, index: true },
    user_proxy_address: { type: String, required: true, index: true },
    trader_proxy_address: { type: String, required: true, index: true },
    trade_id: { type: String, required: true, index: true },
    market_id: { type: String, required: true, index: true },
    asset: { type: String, required: true },
    direction: { type: String, required: true },
    amount: { type: Number, required: true },
    timestamp: { type: Date, required: true },
    created_at: { type: Date, default: Date.now },
    settled: { type: Boolean, default: false, index: true },
    settled_at: { type: Date, default: null },
  },
  { collection: "copied_trades" }
);

CopiedTradeSchema.index(
  { user_proxy_address: 1, trade_id: 1 },
  { unique: true }
);

export const CopiedTrade = model<CopiedTradeDoc>(
  "CopiedTrade",
  CopiedTradeSchema
);
