import mongoose from "mongoose";
import type { PipelineStage } from "mongoose";
import { Purchase } from "../models/purchase.js";
import { SupplierPayment } from "../models/supplierPayment.js";

async function sum(model: { aggregate: (pipeline: PipelineStage[]) => Promise<Array<{ total: number }>> }, supplierId: string, field: string) {
  const [result] = await model.aggregate([
    { $match: { supplier: new mongoose.Types.ObjectId(supplierId) } },
    { $group: { _id: null, total: { $sum: `$${field}` } } },
  ]);
  return result?.total ?? 0;
}

export async function computeBalance(supplierId: string, openingBalance: number) {
  const purchased = await sum(Purchase, supplierId, "total");
  const paid = await sum(SupplierPayment, supplierId, "amount");
  return openingBalance + purchased - paid;
}
