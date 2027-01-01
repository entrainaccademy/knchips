import mongoose, { Schema } from "mongoose";

const invoiceLineSchema = new Schema(
  { productName: { type: String, required: true }, qty: { type: Number, required: true }, rate: { type: Number, required: true }, amount: { type: Number, required: true } },
  { _id: false },
);

const invoiceSchema = new Schema(
  {
    order: { type: Schema.Types.ObjectId, ref: "Order", required: true },
    shop: { type: Schema.Types.ObjectId, ref: "Shop", required: true },
    shopName: { type: String, required: true },
    driverName: { type: String, required: true },
    date: { type: String, required: true },
    lines: { type: [invoiceLineSchema], required: true },
    total: { type: Number, required: true, min: 0 },
  },
  { timestamps: true },
);

export const Invoice = mongoose.model("Invoice", invoiceSchema);
