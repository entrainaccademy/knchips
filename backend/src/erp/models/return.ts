import mongoose, { Schema } from "mongoose";

export const RETURN_CONDITIONS = ["Sellable", "Damaged"] as const;

const returnSchema = new Schema(
  {
    shop: { type: Schema.Types.ObjectId, ref: "Shop", required: true },
    shopName: { type: String, required: true },
    driverName: { type: String, trim: true },
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    productName: { type: String, required: true },
    qty: { type: Number, required: true, min: 0.0001 },
    condition: { type: String, enum: RETURN_CONDITIONS, required: true },
    credit: { type: Number, required: true, min: 0 },
    date: { type: String, required: true },
    createdBy: { type: String, required: true },
  },
  { timestamps: true },
);

export const Return = mongoose.model("Return", returnSchema);
