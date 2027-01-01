import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireStaffRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { VanStock } from "./models/vanStock.js";
import { recordProductMovement } from "./services/stock.js";
import { writeAudit } from "./services/audit.js";

const today = () => new Date().toISOString().slice(0, 10);
const returnSchema = z.object({ driverName: z.string().trim().min(1), productId: z.string().min(1), qty: z.number().positive(), date: z.string().trim().min(1).optional() });

export function vanStockRoutes() {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res) => {
    const { driver } = req.query as { driver?: string };
    const filter: Record<string, unknown> = driver ? { driverName: driver } : {};
    const stock = await VanStock.find({ ...filter, qty: { $gt: 0 } }).sort({ driverName: 1 }).lean();
    res.json({ vanStock: stock.map((s) => ({ ...s, id: String(s._id) })) });
  });

  router.post("/return", requireStaffRole("Warehouse Staff"), async (req, res) => {
    const input = returnSchema.parse(req.body);
    const updated = await VanStock.findOneAndUpdate(
      { driverName: input.driverName, product: input.productId, qty: { $gte: input.qty } },
      { $inc: { qty: -input.qty } },
      { new: true },
    );
    if (!updated) throw new HttpError(400, "Insufficient van stock for this driver/product");
    const date = input.date || today();
    await recordProductMovement({ productId: input.productId, type: "van-return", qty: input.qty, refType: "van-return", date, user: res.locals.user });
    await writeAudit("vanStock", String(updated._id), "return", res.locals.user, null, input);
    res.json({ vanStock: { ...updated.toObject(), id: String(updated._id) } });
  });

  return router;
}
