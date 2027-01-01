import { Router } from "express";
import { z } from "zod";
import { requireDriverAuth } from "../middleware/driverAuth.js";
import { HttpError } from "../middleware/errors.js";
import { Driver, toPublicDriver } from "../models/Driver.js";
import { hashPassword, pinSchema, verifyPassword } from "../utils/password.js";
import { Order } from "./models/order.js";
import { VanStock } from "./models/vanStock.js";
import { Shop } from "./models/shop.js";
import { Product } from "./models/product.js";
import { Collection, COLLECTION_METHODS } from "./models/collection.js";
import { Return, RETURN_CONDITIONS } from "./models/return.js";
import { DriverSettlement } from "./models/driverSettlement.js";
import { deliverOrder } from "./services/deliverOrder.js";
import { recordProductMovement } from "./services/stock.js";
import { computeShopBalance } from "./services/shopBalance.js";
import { writeAudit } from "./services/audit.js";

const today = () => new Date().toISOString().slice(0, 10);

const orderLineSchema = z.object({ productId: z.string().min(1), qty: z.number().positive() });
const createOrderSchema = z.object({
  shopId: z.string().min(1),
  date: z.string().trim().min(1),
  lines: z.array(orderLineSchema).min(1, "Add at least one product line"),
});
const deliverLineSchema = z.object({ productId: z.string().min(1), actualQty: z.number().min(0) });
const deliverSchema = z.object({ lines: z.array(deliverLineSchema).min(1), date: z.string().trim().min(1).optional() });
const vanReturnSchema = z.object({ productId: z.string().min(1), qty: z.number().positive(), date: z.string().trim().min(1).optional() });
const collectionSchema = z.object({ shopId: z.string().min(1), amount: z.number().positive(), method: z.enum(COLLECTION_METHODS), date: z.string().trim().min(1), reference: z.string().trim().max(100).optional() });
const returnSchema = z.object({ shopId: z.string().min(1), productId: z.string().min(1), qty: z.number().positive(), condition: z.enum(RETURN_CONDITIONS), date: z.string().trim().min(1).optional() });
const settlementSchema = z.object({ date: z.string().trim().min(1), closingStock: z.number().min(0).optional(), cashHandedOver: z.number().min(0), digitalReceipts: z.number().min(0) });
const changePinSchema = z.object({ currentPin: z.string().min(1, "Enter your current PIN"), newPin: pinSchema });

async function withShopBalance(shop: { _id: unknown; openingBalance: number; toObject: () => Record<string, unknown> }) {
  const balance = await computeShopBalance(String(shop._id), shop.openingBalance);
  return { ...shop.toObject(), id: String(shop._id), balance };
}

/**
 * The driver-facing app surface: every route here is scoped to the signed-in driver's own name,
 * never to an id supplied by the caller, so one driver's session can't read or act on another's
 * orders, van stock or settlements.
 */
export function driverAppRoutes() {
  const router = Router();
  router.use(requireDriverAuth);

  router.get("/me", (_req, res) => {
    res.json({ driver: toPublicDriver(res.locals.driver) });
  });

  router.post("/change-pin", async (req, res) => {
    const input = changePinSchema.parse(req.body);
    const driver = await Driver.findById(res.locals.driver._id).select("+pinHash");
    if (!driver) throw new HttpError(404, "Driver not found");
    const valid = await verifyPassword(input.currentPin, driver.pinHash);
    if (!valid) throw new HttpError(401, "Current PIN is incorrect");
    driver.pinHash = await hashPassword(input.newPin);
    await driver.save();
    await writeAudit("driver", String(driver._id), "change-pin", res.locals.driver, null, null);
    res.status(204).end();
  });

  router.get("/shops", async (_req, res) => {
    const shops = await Shop.find({ driverName: res.locals.driver.name, status: "active" }).sort({ name: 1 });
    res.json({ shops: await Promise.all(shops.map(withShopBalance)) });
  });

  router.get("/products", async (_req, res) => {
    const products = await Product.find({ status: "active" }).sort({ name: 1 }).lean();
    res.json({ products: products.map((p) => ({ ...p, id: String(p._id) })) });
  });

  router.get("/orders/:id", async (req, res) => {
    const order = await Order.findById(req.params.id).lean();
    if (!order) throw new HttpError(404, "Order not found");
    if (order.driverName !== res.locals.driver.name) throw new HttpError(403, "This order isn't assigned to you");
    res.json({ order: { ...order, id: String(order._id) } });
  });

  router.get("/orders", async (req, res) => {
    const { status } = req.query as { status?: string };
    const filter: Record<string, unknown> = { driverName: res.locals.driver.name };
    if (status) filter.status = status;
    const orders = await Order.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ orders: orders.map((o) => ({ ...o, id: String(o._id) })) });
  });

  router.post("/orders", async (req, res) => {
    const input = createOrderSchema.parse(req.body);
    const driverName = res.locals.driver.name;
    const shop = await Shop.findById(input.shopId);
    if (!shop || shop.status !== "active") throw new HttpError(404, "Shop not found or not active");
    if (shop.driverName !== driverName) throw new HttpError(403, "This shop isn't on your route");

    const lines = [];
    for (const line of input.lines) {
      const product = await Product.findById(line.productId);
      if (!product || product.status !== "active") throw new HttpError(404, "Product not found or not active");
      lines.push({ product: product._id, productName: product.name, qty: line.qty, rate: product.price, amount: line.qty * product.price });
    }
    const total = lines.reduce((sum, l) => sum + l.amount, 0);
    const balance = await computeShopBalance(String(shop._id), shop.openingBalance);
    if (shop.creditLimit !== undefined && shop.creditLimit !== null && balance + total > shop.creditLimit) {
      throw new HttpError(400, `This order would push ${shop.name} over its credit limit of ₹${shop.creditLimit}`);
    }

    const order = await Order.create({ shop: shop._id, shopName: shop.name, driverName, date: input.date, lines, total, createdBy: driverName });
    await writeAudit("order", String(order._id), "create", res.locals.driver, null, order.toObject());
    res.status(201).json({ order: { ...order.toObject(), id: String(order._id) } });
  });

  router.post("/orders/:id/deliver", async (req, res) => {
    const input = deliverSchema.parse(req.body);
    const existing = await Order.findById(req.params.id).lean();
    if (!existing) throw new HttpError(404, "Order not found");
    if (existing.driverName !== res.locals.driver.name) throw new HttpError(403, "This order isn't assigned to you");
    const { order, invoice } = await deliverOrder(req.params.id, input.lines, input.date);
    await writeAudit("order", String(order._id), "deliver", res.locals.driver, null, { invoiceId: String(invoice._id) });
    res.json({ order: { ...order.toObject(), id: String(order._id) }, invoice: { ...invoice.toObject(), id: String(invoice._id) } });
  });

  router.get("/van-stock", async (_req, res) => {
    const stock = await VanStock.find({ driverName: res.locals.driver.name, qty: { $gt: 0 } }).sort({ productName: 1 }).lean();
    res.json({ vanStock: stock.map((s) => ({ ...s, id: String(s._id) })) });
  });

  router.post("/van-stock/return", async (req, res) => {
    const input = vanReturnSchema.parse(req.body);
    const driverName = res.locals.driver.name;
    const updated = await VanStock.findOneAndUpdate(
      { driverName, product: input.productId, qty: { $gte: input.qty } },
      { $inc: { qty: -input.qty } },
      { new: true },
    );
    if (!updated) throw new HttpError(400, "Insufficient van stock for this product");
    await recordProductMovement({ productId: input.productId, type: "van-return", qty: input.qty, refType: "van-return", date: input.date || today(), user: res.locals.driver });
    await writeAudit("vanStock", String(updated._id), "return", res.locals.driver, null, input);
    res.json({ vanStock: { ...updated.toObject(), id: String(updated._id) } });
  });

  router.get("/collections", async (_req, res) => {
    const collections = await Collection.find({ driverName: res.locals.driver.name }).sort({ createdAt: -1 }).lean();
    res.json({ collections: collections.map((c) => ({ ...c, id: String(c._id) })) });
  });

  router.post("/collections", async (req, res) => {
    const input = collectionSchema.parse(req.body);
    const shop = await Shop.findById(input.shopId);
    if (!shop) throw new HttpError(404, "Shop not found");
    if (shop.driverName !== res.locals.driver.name) throw new HttpError(403, "This shop isn't on your route");
    const balance = await computeShopBalance(String(shop._id), shop.openingBalance);
    if (input.amount > balance) throw new HttpError(400, "Amount must be within the outstanding balance");
    const collection = await Collection.create({
      shop: shop._id,
      shopName: shop.name,
      driverName: res.locals.driver.name,
      amount: input.amount,
      method: input.method,
      date: input.date,
      reference: input.reference,
      createdBy: res.locals.driver.name,
    });
    await writeAudit("collection", String(collection._id), "create", res.locals.driver, null, collection.toObject());
    res.status(201).json({ collection: { ...collection.toObject(), id: String(collection._id) } });
  });

  router.get("/returns", async (_req, res) => {
    const returns = await Return.find({ driverName: res.locals.driver.name }).sort({ createdAt: -1 }).lean();
    res.json({ returns: returns.map((r) => ({ ...r, id: String(r._id) })) });
  });

  router.post("/returns", async (req, res) => {
    const input = returnSchema.parse(req.body);
    const shop = await Shop.findById(input.shopId);
    if (!shop) throw new HttpError(404, "Shop not found");
    if (shop.driverName !== res.locals.driver.name) throw new HttpError(403, "This shop isn't on your route");
    const product = await Product.findById(input.productId);
    if (!product || product.status !== "active") throw new HttpError(404, "Product not found or not active");

    const date = input.date || today();
    const credit = input.qty * product.price;
    if (input.condition === "Sellable") {
      await recordProductMovement({ productId: String(product._id), type: "return", qty: input.qty, refType: "return", date, user: res.locals.driver });
    }
    const ret = await Return.create({
      shop: shop._id,
      shopName: shop.name,
      driverName: res.locals.driver.name,
      product: product._id,
      productName: product.name,
      qty: input.qty,
      condition: input.condition,
      credit,
      date,
      createdBy: res.locals.driver.name,
    });
    await writeAudit("return", String(ret._id), "create", res.locals.driver, null, ret.toObject());
    res.status(201).json({ return: { ...ret.toObject(), id: String(ret._id) } });
  });

  router.get("/settlements", async (_req, res) => {
    const settlements = await DriverSettlement.find({ driverName: res.locals.driver.name }).sort({ createdAt: -1 }).lean();
    res.json({ settlements: settlements.map((s) => ({ ...s, id: String(s._id) })) });
  });

  router.post("/settlements", async (req, res) => {
    const input = settlementSchema.parse(req.body);
    const driverName = res.locals.driver.name;
    const unsettled = await Collection.find({ driverName, settlement: { $exists: false } });
    const cashCollected = unsettled.filter((c) => c.method === "Cash").reduce((sum, c) => sum + c.amount, 0);
    const digitalCollected = unsettled.filter((c) => c.method !== "Cash").reduce((sum, c) => sum + c.amount, 0);
    const settlement = await DriverSettlement.create({
      driverName,
      date: input.date,
      closingStock: input.closingStock,
      cashHandedOver: input.cashHandedOver,
      digitalReceipts: input.digitalReceipts,
      cashCollected,
      digitalCollected,
      cashVariance: input.cashHandedOver - cashCollected,
      digitalVariance: input.digitalReceipts - digitalCollected,
      collectionIds: unsettled.map((c) => c._id),
      createdBy: driverName,
    });
    await writeAudit("driverSettlement", String(settlement._id), "create", res.locals.driver, null, settlement.toObject());
    res.status(201).json({ settlement: { ...settlement.toObject(), id: String(settlement._id) } });
  });

  return router;
}
