import mongoose, { Schema } from "mongoose";

export const BATCH_STATUSES = ["planned", "issued", "completed"] as const;

const batchLineSchema = new Schema(
  {
    material: { type: Schema.Types.ObjectId, ref: "RawMaterial", required: true },
    materialName: { type: String, required: true },
    qty: { type: Number, required: true, min: 0.0001 },
    unit: { type: String, required: true },
    costAtIssue: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const batchSchema = new Schema(
  {
    productId: { type: String, required: true },
    productName: { type: String, required: true },
    plannedQty: { type: Number, required: true, min: 0.0001 },
    date: { type: String, required: true },
    status: { type: String, enum: BATCH_STATUSES, default: "planned", required: true },
    lines: { type: [batchLineSchema], default: [] },
    materialCost: { type: Number, default: 0, min: 0 },
    actualOutput: { type: Number, min: 0 },
    rejectedQty: { type: Number, min: 0 },
    rejectReason: { type: String, trim: true },
    createdBy: { type: String, required: true },
  },
  { timestamps: true },
);

export const Batch = mongoose.model("Batch", batchSchema);
