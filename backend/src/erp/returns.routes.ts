import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireStaffRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { Shop } from "./models/shop.js";
import { Product } from "./models/product.js";
import { Return, RETURN_CONDITIONS } from "./models/return.js";
import { recordProductMovement } from "./services/stock.js";
import { writeAudit } from "./services/audit.js";

const today = () => new Date().toISOString().slice(0, 10);

const createSchema = z.object({
  shopId: z.string().min(1),
  productId: z.string().min(1),
  qty: z.number().positive(),
  condition: z.enum(RETURN_CONDITIONS),
  date: z.string().trim().min(1).optional(),
});

export function returnsRoutes() {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res) => {
    const { shop } = req.query as { shop?: string };
    const filter: Record<string, unknown> = shop ? { shop } : {};
    const returns = await Return.find(filter).sort({ date: -1, createdAt: -1 }).lean();
    res.json({ returns: returns.map((r) => ({ ...r, id: String(r._id) })) });
  });

  router.post("/", requireStaffRole("Warehouse Staff", "Accountant"), async (req, res) => {
    const input = createSchema.parse(req.body);
    const shop = await Shop.findById(input.shopId);
    if (!shop) throw new HttpError(404, "Shop not found");
    const product = await Product.findById(input.productId);
    if (!product || product.status !== "active") throw new HttpError(404, "Product not found or not active");

    const date = input.date || today();
    const credit = input.qty * product.price;
    if (input.condition === "Sellable") {
      await recordProductMovement({ productId: String(product._id), type: "return", qty: input.qty, refType: "return", date, user: res.locals.user });
    }
    const ret = await Return.create({
      shop: shop._id,
      shopName: shop.name,
      driverName: shop.driverName,
      product: product._id,
      productName: product.name,
      qty: input.qty,
      condition: input.condition,
      credit,
      date,
      createdBy: res.locals.user.name,
    });
    await writeAudit("return", String(ret._id), "create", res.locals.user, null, ret.toObject());
    res.status(201).json({ return: { ...ret.toObject(), id: String(ret._id) } });
  });

  return router;
}
