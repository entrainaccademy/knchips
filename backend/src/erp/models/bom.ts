import mongoose, { Schema } from "mongoose";

const bomLineSchema = new Schema(
  {
    material: { type: Schema.Types.ObjectId, ref: "RawMaterial", required: true },
    materialName: { type: String, required: true },
    qtyPerUnit: { type: Number, required: true, min: 0.0001 },
    unit: { type: String, required: true },
  },
  { _id: false },
);

const bomSchema = new Schema(
  {
    productId: { type: String, required: true, unique: true },
    productName: { type: String, required: true },
    lines: { type: [bomLineSchema], default: [] },
  },
  { timestamps: true },
);

export const Bom = mongoose.model("Bom", bomSchema);
