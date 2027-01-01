import mongoose from "mongoose";
import type { PipelineStage } from "mongoose";
import { Invoice } from "../models/invoice.js";
import { Collection } from "../models/collection.js";
import { Return } from "../models/return.js";

async function sum(model: { aggregate: (pipeline: PipelineStage[]) => Promise<Array<{ total: number }>> }, shopId: string, field: string) {
  const [result] = await model.aggregate([
    { $match: { shop: new mongoose.Types.ObjectId(shopId) } },
    { $group: { _id: null, total: { $sum: `$${field}` } } },
  ]);
  return result?.total ?? 0;
}

export async function computeShopBalance(shopId: string, openingBalance: number) {
  const invoiced = await sum(Invoice, shopId, "total");
  const collected = await sum(Collection, shopId, "amount");
  const credited = await sum(Return, shopId, "credit");
  return openingBalance + invoiced - collected - credited;
}
