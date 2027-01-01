import mongoose, { Schema } from "mongoose";

export const COLLECTION_METHODS = ["Cash", "UPI", "Bank transfer"] as const;

const collectionSchema = new Schema(
  {
    shop: { type: Schema.Types.ObjectId, ref: "Shop", required: true },
    shopName: { type: String, required: true },
    driverName: { type: String, trim: true },
    amount: { type: Number, required: true, min: 0.01 },
    method: { type: String, enum: COLLECTION_METHODS, required: true },
    date: { type: String, required: true },
    reference: { type: String, trim: true },
    settlement: { type: Schema.Types.ObjectId, ref: "DriverSettlement" },
    createdBy: { type: String, required: true },
  },
  { timestamps: true },
);

export const Collection = mongoose.model("Collection", collectionSchema);
