import mongoose, { Schema } from "mongoose";

const vanStockSchema = new Schema(
  {
    driverName: { type: String, required: true },
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    productName: { type: String, required: true },
    qty: { type: Number, required: true, default: 0, min: 0 },
  },
  { timestamps: true },
);
vanStockSchema.index({ driverName: 1, product: 1 }, { unique: true });

export const VanStock = mongoose.model("VanStock", vanStockSchema);
