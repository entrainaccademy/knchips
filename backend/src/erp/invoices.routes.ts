import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { Invoice } from "./models/invoice.js";

export function invoicesRoutes() {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res) => {
    const { shop, from, to } = req.query as { shop?: string; from?: string; to?: string };
    const filter: Record<string, unknown> = {};
    if (shop) filter.shop = shop;
    if (from || to) filter.date = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
    const invoices = await Invoice.find(filter).sort({ date: -1, createdAt: -1 }).lean();
    res.json({ invoices: invoices.map((i) => ({ ...i, id: String(i._id) })) });
  });

  router.get("/:id", async (req, res) => {
    const invoice = await Invoice.findById(req.params.id).lean();
    if (!invoice) throw new HttpError(404, "Invoice not found");
    res.json({ invoice: { ...invoice, id: String(invoice._id) } });
  });

  return router;
}
