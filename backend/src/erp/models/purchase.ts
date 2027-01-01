import mongoose, { Schema } from "mongoose";

const purchaseLineSchema = new Schema(
  {
    material: { type: Schema.Types.ObjectId, ref: "RawMaterial", required: true },
    materialName: { type: String, required: true },
    qty: { type: Number, required: true, min: 0.0001 },
    unit: { type: String, required: true },
    rate: { type: Number, required: true, min: 0 },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const purchaseSchema = new Schema(
  {
    supplier: { type: Schema.Types.ObjectId, ref: "Supplier", required: true },
    supplierName: { type: String, required: true },
    invoiceNumber: { type: String, trim: true },
    date: { type: String, required: true },
    lines: { type: [purchaseLineSchema], required: true, validate: (v: unknown[]) => v.length > 0 },
    total: { type: Number, required: true, min: 0 },
    notes: { type: String, trim: true },
    createdBy: { type: String, required: true },
  },
  { timestamps: true },
);

export const Purchase = mongoose.model("Purchase", purchaseSchema);
