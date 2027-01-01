import mongoose, { Schema } from "mongoose";

export const SETTLEMENT_STATUSES = ["pending", "approved", "rejected"] as const;

const driverSettlementSchema = new Schema(
  {
    driverName: { type: String, required: true, trim: true },
    date: { type: String, required: true },
    closingStock: { type: Number, min: 0 },
    cashHandedOver: { type: Number, required: true, min: 0 },
    digitalReceipts: { type: Number, required: true, min: 0 },
    cashCollected: { type: Number, required: true, min: 0 },
    digitalCollected: { type: Number, required: true, min: 0 },
    cashVariance: { type: Number, required: true },
    digitalVariance: { type: Number, required: true },
    status: { type: String, enum: SETTLEMENT_STATUSES, default: "pending", required: true },
    collectionIds: [{ type: Schema.Types.ObjectId, ref: "Collection" }],
    createdBy: { type: String, required: true },
  },
  { timestamps: true },
);

export const DriverSettlement = mongoose.model("DriverSettlement", driverSettlementSchema);
