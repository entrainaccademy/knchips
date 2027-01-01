import mongoose, { Schema } from "mongoose";

const erpSchema = new Schema({
  key: { type: String, required: true, unique: true },
  version: { type: Number, required: true, default: 1 },
  data: { type: Schema.Types.Mixed, required: true },
}, { timestamps: true, minimize: false });

export const ErpWorkspace = mongoose.model("ErpWorkspace", erpSchema);
