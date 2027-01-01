import mongoose, { Schema } from "mongoose";

export const ORDER_STATUSES = ["booked", "prepared", "loaded", "delivered", "cancelled"] as const;

const orderLineSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    productName: { type: String, required: true },
    qty: { type: Number, required: true, min: 0.0001 },
    rate: { type: Number, required: true, min: 0 },
    amount: { type: Number, required: true, min: 0 },
    preparedQty: { type: Number, min: 0 },
    loadedQty: { type: Number, min: 0 },
    deliveredQty: { type: Number, min: 0 },
  },
  { _id: false },
);

const orderSchema = new Schema(
  {
    shop: { type: Schema.Types.ObjectId, ref: "Shop", required: true },
    shopName: { type: String, required: true },
    driverName: { type: String, required: true },
    date: { type: String, required: true },
    status: { type: String, enum: ORDER_STATUSES, default: "booked", required: true },
    lines: { type: [orderLineSchema], required: true, validate: (v: unknown[]) => v.length > 0 },
    total: { type: Number, required: true, min: 0 },
    createdBy: { type: String, required: true },
  },
  { timestamps: true },
);

export const Order = mongoose.model("Order", orderSchema);
