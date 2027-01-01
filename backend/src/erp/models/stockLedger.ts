import mongoose, { Schema } from "mongoose";

export const STOCK_ITEM_TYPES = ["raw", "product"] as const;
export const STOCK_MOVEMENT_TYPES = [
  "opening",
  "purchase",
  "issue",
  "output",
  "adjustment",
  "van-load",
  "van-return",
  "return",
] as const;

const stockLedgerSchema = new Schema(
  {
    itemType: { type: String, enum: STOCK_ITEM_TYPES, required: true },
    itemId: { type: Schema.Types.ObjectId, required: true },
    itemName: { type: String, required: true },
    type: { type: String, enum: STOCK_MOVEMENT_TYPES, required: true },
    qty: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    reason: { type: String, trim: true },
    refType: { type: String, trim: true },
    refId: { type: String, trim: true },
    date: { type: String, required: true },
    userId: { type: String, required: true },
    userName: { type: String, required: true },
  },
  { timestamps: true },
);
stockLedgerSchema.index({ itemType: 1, itemId: 1, createdAt: -1 });

export const StockLedger = mongoose.model("StockLedger", stockLedgerSchema);
