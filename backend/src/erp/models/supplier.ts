import mongoose, { Schema } from "mongoose";

export const SUPPLIER_STATUSES = ["active", "blocked"] as const;

const supplierSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    contactName: { type: String, trim: true },
    phone: { type: String, trim: true },
    gstin: { type: String, trim: true, uppercase: true },
    location: { type: String, trim: true },
    materialIds: [{ type: Schema.Types.ObjectId, ref: "RawMaterial" }],
    creditLimit: { type: Number, min: 0 },
    bankDetails: { type: String, trim: true },
    status: { type: String, enum: SUPPLIER_STATUSES, default: "active", required: true },
    openingBalance: { type: Number, default: 0 },
    openingBalanceDate: { type: Date },
    notes: { type: String, trim: true },
  },
  { timestamps: true },
);

export const Supplier = mongoose.model("Supplier", supplierSchema);
