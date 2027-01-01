import mongoose, { Schema } from "mongoose";

export const PRODUCT_STATUSES = ["active", "inactive"] as const;

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    size: { type: String, required: true, trim: true },
    sku: { type: String, trim: true },
    price: { type: Number, required: true, min: 0 },
    cost: { type: Number, default: 0, min: 0 },
    stock: { type: Number, default: 0 },
    reorderLevel: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: PRODUCT_STATUSES, default: "active", required: true },
  },
  { timestamps: true },
);

export const Product = mongoose.model("Product", productSchema);
