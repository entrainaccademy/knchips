import mongoose, { Schema } from "mongoose";

export const SHOP_STATUSES = ["active", "blocked"] as const;

const shopSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    contactName: { type: String, trim: true },
    phone: { type: String, trim: true },
    location: { type: String, trim: true },
    gstin: { type: String, trim: true, uppercase: true },
    driverName: { type: String, trim: true },
    creditLimit: { type: Number, min: 0 },
    creditDays: { type: Number, min: 0 },
    status: { type: String, enum: SHOP_STATUSES, default: "active", required: true },
    openingBalance: { type: Number, default: 0 },
    openingBalanceDate: { type: Date },
    notes: { type: String, trim: true },
  },
  { timestamps: true },
);

export const Shop = mongoose.model("Shop", shopSchema);
