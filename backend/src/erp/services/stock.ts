import { HttpError } from "../../middleware/errors.js";
import { RawMaterial } from "../models/rawMaterial.js";
import { Product } from "../models/product.js";
import { StockLedger, type STOCK_MOVEMENT_TYPES } from "../models/stockLedger.js";
import type { Actor } from "./audit.js";

type MovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

type MovementParams = {
  type: MovementType;
  qty: number;
  reason?: string;
  refType?: string;
  refId?: string;
  date: string;
  user: Actor;
};

async function logMovement(itemType: "raw" | "product", item: { _id: unknown; name: string; stock: number }, params: MovementParams) {
  const { type, qty, reason, refType, refId, date, user } = params;
  await StockLedger.create({
    itemType,
    itemId: String(item._id),
    itemName: item.name,
    type,
    qty,
    balanceAfter: item.stock,
    reason,
    refType,
    refId,
    date,
    userId: String(user._id),
    userName: user.name,
  });
}

export async function recordRawMaterialMovement(params: MovementParams & { materialId: string }) {
  if (params.qty === 0) throw new HttpError(400, "Quantity must not be zero");
  const filter: Record<string, unknown> = { _id: params.materialId, status: "active" };
  if (params.qty < 0) filter.stock = { $gte: -params.qty };
  const material = await RawMaterial.findOneAndUpdate(filter, { $inc: { stock: params.qty } }, { new: true });
  if (!material) {
    const existing = await RawMaterial.findById(params.materialId);
    if (!existing || existing.status !== "active") throw new HttpError(404, "Raw material not found");
    throw new HttpError(400, `Not enough stock of ${existing.name} for this movement`);
  }
  await logMovement("raw", material, params);
  return material;
}
export const getRawMaterialLedger = (materialId: string) => StockLedger.find({ itemType: "raw", itemId: materialId }).sort({ createdAt: -1 }).lean();

export async function recordProductMovement(params: MovementParams & { productId: string }) {
  if (params.qty === 0) throw new HttpError(400, "Quantity must not be zero");
  const filter: Record<string, unknown> = { _id: params.productId, status: "active" };
  if (params.qty < 0) filter.stock = { $gte: -params.qty };
  const product = await Product.findOneAndUpdate(filter, { $inc: { stock: params.qty } }, { new: true });
  if (!product) {
    const existing = await Product.findById(params.productId);
    if (!existing || existing.status !== "active") throw new HttpError(404, "Product not found");
    throw new HttpError(400, `Not enough stock of ${existing.name} for this movement`);
  }
  await logMovement("product", product, params);
  return product;
}
export const getProductLedger = (productId: string) => StockLedger.find({ itemType: "product", itemId: productId }).sort({ createdAt: -1 }).lean();
