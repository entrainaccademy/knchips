import mongoose, { Schema } from "mongoose";

export const RAW_MATERIAL_STATUSES = ["active", "inactive"] as const;

const rawMaterialSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, trim: true },
    unit: { type: String, required: true, trim: true },
    reorderLevel: { type: Number, default: 0, min: 0 },
    stock: { type: Number, default: 0 },
    avgCost: { type: Number, default: 0, min: 0 },
    lastCost: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: RAW_MATERIAL_STATUSES, default: "active", required: true },
  },
  { timestamps: true },
);

export const RawMaterial = mongoose.model("RawMaterial", rawMaterialSchema);
