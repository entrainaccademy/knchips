import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireStaffRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { Shop, SHOP_STATUSES } from "./models/shop.js";
import { Invoice } from "./models/invoice.js";
import { Collection } from "./models/collection.js";
import { Return } from "./models/return.js";
import { computeShopBalance } from "./services/shopBalance.js";
import { writeAudit } from "./services/audit.js";

const createSchema = z.object({
  name: z.string().trim().min(1).max(200),
  contactName: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(30).optional(),
  location: z.string().trim().max(200).optional(),
  gstin: z.string().trim().max(20).optional(),
  driverName: z.string().trim().max(100).optional(),
  creditLimit: z.number().min(0).optional(),
  creditDays: z.number().min(0).optional(),
  openingBalance: z.number().optional(),
  notes: z.string().trim().max(1000).optional(),
});
const updateSchema = createSchema.partial();
const statusSchema = z.object({ status: z.enum(SHOP_STATUSES) });

async function withBalance(shop: { _id: unknown; openingBalance: number; toObject: () => Record<string, unknown> }) {
  const balance = await computeShopBalance(String(shop._id), shop.openingBalance);
  return { ...shop.toObject(), id: String(shop._id), balance };
}

export function shopsRoutes() {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res) => {
    const { q, status, driver } = req.query as { q?: string; status?: string; driver?: string };
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (driver) filter.driverName = driver;
    if (q) filter.$or = [{ name: new RegExp(q, "i") }, { phone: new RegExp(q, "i") }, { location: new RegExp(q, "i") }];
    const shops = await Shop.find(filter).sort({ name: 1 });
    res.json({ shops: await Promise.all(shops.map(withBalance)) });
  });

  router.post("/", requireStaffRole("Accountant"), async (req, res) => {
    const input = createSchema.parse(req.body);
    const shop = await Shop.create(input);
    await writeAudit("shop", String(shop._id), "create", res.locals.user, null, input);
    res.status(201).json({ shop: await withBalance(shop) });
  });

  router.get("/:id", async (req, res) => {
    const shop = await Shop.findById(req.params.id);
    if (!shop) throw new HttpError(404, "Shop not found");
    const [invoices, collections, returns] = await Promise.all([
      Invoice.find({ shop: shop._id }).sort({ date: -1 }).lean(),
      Collection.find({ shop: shop._id }).sort({ date: -1 }).lean(),
      Return.find({ shop: shop._id }).sort({ date: -1 }).lean(),
    ]);
    const ledger = [
      ...invoices.map((i) => ({ kind: "invoice" as const, id: String(i._id), date: i.date, amount: i.total })),
      ...collections.map((c) => ({ kind: "collection" as const, id: String(c._id), date: c.date, amount: -c.amount, ref: c.reference })),
      ...returns.map((r) => ({ kind: "return" as const, id: String(r._id), date: r.date, amount: -r.credit })),
    ].sort((a, b) => (a.date < b.date ? 1 : -1));
    res.json({ shop: await withBalance(shop), ledger });
  });

  router.patch("/:id", requireStaffRole("Accountant"), async (req, res) => {
    const input = updateSchema.parse(req.body);
    const before = await Shop.findById(req.params.id);
    if (!before) throw new HttpError(404, "Shop not found");
    const shop = await Shop.findByIdAndUpdate(req.params.id, input, { new: true, runValidators: true });
    if (!shop) throw new HttpError(404, "Shop not found");
    await writeAudit("shop", String(shop._id), "update", res.locals.user, before.toObject(), input);
    res.json({ shop: await withBalance(shop) });
  });

  router.post("/:id/status", requireStaffRole("Accountant"), async (req, res) => {
    const { status } = statusSchema.parse(req.body);
    const before = await Shop.findById(req.params.id);
    if (!before) throw new HttpError(404, "Shop not found");
    const shop = await Shop.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!shop) throw new HttpError(404, "Shop not found");
    await writeAudit("shop", String(shop._id), "status", res.locals.user, { status: before.status }, { status });
    res.json({ shop: await withBalance(shop) });
  });

  return router;
}
