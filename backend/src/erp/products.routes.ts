import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireStaffRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { Product, PRODUCT_STATUSES } from "./models/product.js";
import { recordProductMovement, getProductLedger } from "./services/stock.js";
import { writeAudit } from "./services/audit.js";

const today = () => new Date().toISOString().slice(0, 10);

const createSchema = z.object({
  name: z.string().trim().min(1).max(200),
  size: z.string().trim().min(1).max(50),
  sku: z.string().trim().max(50).optional(),
  price: z.number().min(0),
  cost: z.number().min(0).optional(),
  reorderLevel: z.number().min(0).optional(),
  openingStock: z.number().min(0).optional(),
});
const updateSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  size: z.string().trim().min(1).max(50).optional(),
  sku: z.string().trim().max(50).optional(),
  price: z.number().min(0).optional(),
  cost: z.number().min(0).optional(),
  reorderLevel: z.number().min(0).optional(),
  status: z.enum(PRODUCT_STATUSES).optional(),
});
const adjustSchema = z.object({ qty: z.number().refine((v) => v !== 0, "Quantity must not be zero"), reason: z.string().trim().min(1).max(300), date: z.string().trim().min(1).optional() });
const outputSchema = z.object({ qty: z.number().positive(), refType: z.string().trim().max(50).optional(), refId: z.string().trim().max(50).optional(), date: z.string().trim().min(1).optional() });

export function productsRoutes() {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res) => {
    const { status } = req.query as { status?: string };
    const filter: Record<string, unknown> = status ? { status } : {};
    const products = await Product.find(filter).sort({ name: 1 });
    res.json({ products: products.map((p) => ({ ...p.toObject(), id: String(p._id) })) });
  });

  router.post("/", requireStaffRole("Production Staff", "Warehouse Staff"), async (req, res) => {
    const input = createSchema.parse(req.body);
    const product = await Product.create({
      name: input.name,
      size: input.size,
      sku: input.sku,
      price: input.price,
      cost: input.cost ?? 0,
      reorderLevel: input.reorderLevel ?? 0,
    });
    if (input.openingStock) {
      await recordProductMovement({ productId: String(product._id), type: "opening", qty: input.openingStock, date: today(), user: res.locals.user });
    }
    const saved = await Product.findById(product._id);
    await writeAudit("product", String(product._id), "create", res.locals.user, null, input);
    res.status(201).json({ product: { ...saved!.toObject(), id: String(saved!._id) } });
  });

  router.patch("/:id", requireStaffRole("Production Staff", "Warehouse Staff"), async (req, res) => {
    const input = updateSchema.parse(req.body);
    const before = await Product.findById(req.params.id);
    if (!before) throw new HttpError(404, "Product not found");
    const product = await Product.findByIdAndUpdate(req.params.id, input, { new: true, runValidators: true });
    if (!product) throw new HttpError(404, "Product not found");
    await writeAudit("product", String(product._id), "update", res.locals.user, before.toObject(), input);
    res.json({ product: { ...product.toObject(), id: String(product._id) } });
  });

  router.get("/:id/ledger", async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) throw new HttpError(404, "Product not found");
    res.json({ entries: await getProductLedger(req.params.id) });
  });

  router.post("/:id/adjustments", requireStaffRole("Production Staff", "Warehouse Staff"), async (req, res) => {
    const input = adjustSchema.parse(req.body);
    const product = await recordProductMovement({ productId: String(req.params.id), type: "adjustment", qty: input.qty, reason: input.reason, date: input.date || today(), user: res.locals.user });
    await writeAudit("product", String(product._id), "adjustment", res.locals.user, null, input);
    res.json({ product: { ...product.toObject(), id: String(product._id) } });
  });

  router.post("/:id/output", requireStaffRole("Production Staff", "Warehouse Staff"), async (req, res) => {
    const input = outputSchema.parse(req.body);
    const product = await recordProductMovement({ productId: String(req.params.id), type: "output", qty: input.qty, refType: input.refType, refId: input.refId, date: input.date || today(), user: res.locals.user });
    await writeAudit("product", String(product._id), "output", res.locals.user, null, input);
    res.json({ product: { ...product.toObject(), id: String(product._id) } });
  });

  return router;
}
