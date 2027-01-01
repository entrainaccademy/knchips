import mongoose, { Schema } from "mongoose";

export const SUPPLIER_PAYMENT_METHODS = ["Cash", "UPI", "Bank transfer"] as const;

const supplierPaymentSchema = new Schema(
  {
    supplier: { type: Schema.Types.ObjectId, ref: "Supplier", required: true },
    supplierName: { type: String, required: true },
    amount: { type: Number, required: true, min: 0.01 },
    method: { type: String, enum: SUPPLIER_PAYMENT_METHODS, required: true },
    date: { type: String, required: true },
    reference: { type: String, trim: true },
    createdBy: { type: String, required: true },
  },
  { timestamps: true },
);

export const SupplierPayment = mongoose.model("SupplierPayment", supplierPaymentSchema);
