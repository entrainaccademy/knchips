import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireStaffRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { Shop } from "./models/shop.js";
import { Product } from "./models/product.js";
import { Order } from "./models/order.js";
import { VanStock } from "./models/vanStock.js";
import { recordProductMovement } from "./services/stock.js";
import { computeShopBalance } from "./services/shopBalance.js";
import { deliverOrder } from "./services/deliverOrder.js";
import { writeAudit } from "./services/audit.js";

const lineSchema = z.object({ productId: z.string().min(1), qty: z.number().positive() });
const createSchema = z.object({
  shopId: z.string().min(1),
  date: z.string().trim().min(1),
  lines: z.array(lineSchema).min(1, "Add at least one product line"),
});
const deliverLineSchema = z.object({ productId: z.string().min(1), actualQty: z.number().min(0) });
const deliverSchema = z.object({ lines: z.array(deliverLineSchema).min(1), date: z.string().trim().min(1).optional() });
const loadAllSchema = z.object({ driverName: z.string().trim().min(1) });

export function ordersRoutes() {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res) => {
    const { status, shop, driver } = req.query as { status?: string; shop?: string; driver?: string };
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (shop) filter.shop = shop;
    if (driver) filter.driverName = driver;
    const orders = await Order.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ orders: orders.map((o) => ({ ...o, id: String(o._id) })) });
  });

  router.get("/:id", async (req, res) => {
    const order = await Order.findById(req.params.id).lean();
    if (!order) throw new HttpError(404, "Order not found");
    res.json({ order: { ...order, id: String(order._id) } });
  });

  router.post("/", requireStaffRole("Warehouse Staff"), async (req, res) => {
    const input = createSchema.parse(req.body);
    const shop = await Shop.findById(input.shopId);
    if (!shop || shop.status !== "active") throw new HttpError(404, "Shop not found or not active");
    if (!shop.driverName) throw new HttpError(400, "This shop has no assigned driver");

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

    const order = await Order.create({ shop: shop._id, shopName: shop.name, driverName: shop.driverName, date: input.date, lines, total, createdBy: res.locals.user.name });
    await writeAudit("order", String(order._id), "create", res.locals.user, null, order.toObject());
    res.status(201).json({ order: { ...order.toObject(), id: String(order._id) } });
  });

  router.post("/:id/prepare", requireStaffRole("Warehouse Staff"), async (req, res) => {
    const order = await Order.findById(req.params.id);
    if (!order) throw new HttpError(404, "Order not found");
    if (order.status !== "booked") throw new HttpError(400, "Only booked orders can be prepared");
    order.set({ status: "prepared", lines: order.lines.map((l) => ({ ...l.toObject(), preparedQty: l.qty })) });
    await order.save();
    await writeAudit("order", String(order._id), "prepare", res.locals.user, null, null);
    res.json({ order: { ...order.toObject(), id: String(order._id) } });
  });

  router.post("/:id/cancel", requireStaffRole("Warehouse Staff"), async (req, res) => {
    const order = await Order.findById(req.params.id);
    if (!order) throw new HttpError(404, "Order not found");
    if (order.status !== "booked" && order.status !== "prepared") throw new HttpError(400, "Only booked or prepared orders can be cancelled");
    order.status = "cancelled";
    await order.save();
    await writeAudit("order", String(order._id), "cancel", res.locals.user, null, null);
    res.json({ order: { ...order.toObject(), id: String(order._id) } });
  });

  router.post("/load", requireStaffRole("Warehouse Staff"), async (req, res) => {
    const input = loadAllSchema.parse(req.body);
    const orders = await Order.find({ status: "prepared", driverName: input.driverName });
    if (!orders.length) throw new HttpError(400, "No prepared orders for this driver");
    for (const order of orders) {
      const lines = [];
      for (const line of order.lines) {
        await recordProductMovement({ productId: String(line.product), type: "van-load", qty: -line.qty, refType: "order", refId: String(order._id), date: order.date, user: res.locals.user });
        await VanStock.findOneAndUpdate(
          { driverName: input.driverName, product: line.product },
          { $inc: { qty: line.qty }, $setOnInsert: { productName: line.productName }, $set: { productName: line.productName } },
          { upsert: true },
        );
        lines.push({ ...line.toObject(), loadedQty: line.qty });
      }
      order.set({ status: "loaded", lines });
      await order.save();
      await writeAudit("order", String(order._id), "load", res.locals.user, null, null);
    }
    res.json({ loaded: orders.length });
  });

  router.post("/:id/deliver", requireStaffRole("Warehouse Staff"), async (req, res) => {
    const input = deliverSchema.parse(req.body);
    const { order, invoice } = await deliverOrder(String(req.params.id), input.lines, input.date);
    await writeAudit("order", String(order._id), "deliver", res.locals.user, null, { invoiceId: String(invoice._id) });
    res.json({ order: { ...order.toObject(), id: String(order._id) }, invoice: { ...invoice.toObject(), id: String(invoice._id) } });
  });

  return router;
}
