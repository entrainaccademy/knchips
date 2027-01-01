import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireStaffRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { Supplier, SUPPLIER_STATUSES } from "./models/supplier.js";
import { Purchase } from "./models/purchase.js";
import { SupplierPayment } from "./models/supplierPayment.js";
import { computeBalance } from "./services/supplierBalance.js";
import { writeAudit } from "./services/audit.js";

const createSchema = z.object({
  name: z.string().trim().min(1).max(200),
  contactName: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(30).optional(),
  gstin: z.string().trim().max(20).optional(),
  location: z.string().trim().max(300).optional(),
  creditLimit: z.number().min(0).optional(),
  bankDetails: z.string().trim().max(500).optional(),
  openingBalance: z.number().optional(),
  openingBalanceDate: z.string().optional(),
  notes: z.string().trim().max(1000).optional(),
});
const updateSchema = createSchema.partial();
const statusSchema = z.object({ status: z.enum(SUPPLIER_STATUSES) });

async function withBalance(supplier: { _id: unknown; openingBalance: number; toObject: () => Record<string, unknown> }) {
  const balance = await computeBalance(String(supplier._id), supplier.openingBalance);
  return { ...supplier.toObject(), id: String(supplier._id), balance };
}

export function suppliersRoutes() {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res) => {
    const { q, status } = req.query as { q?: string; status?: string };
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (q) filter.$or = [{ name: new RegExp(q, "i") }, { phone: new RegExp(q, "i") }, { gstin: new RegExp(q, "i") }];
    const suppliers = await Supplier.find(filter).sort({ name: 1 });
    res.json({ suppliers: await Promise.all(suppliers.map(withBalance)) });
  });

  router.post("/", requireStaffRole("Accountant"), async (req, res) => {
    const input = createSchema.parse(req.body);
    const supplier = await Supplier.create(input);
    await writeAudit("supplier", String(supplier._id), "create", res.locals.user, null, input);
    res.status(201).json({ supplier: await withBalance(supplier) });
  });

  router.get("/:id", async (req, res) => {
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) throw new HttpError(404, "Supplier not found");
    const [purchases, payments] = await Promise.all([
      Purchase.find({ supplier: supplier._id }).sort({ date: -1 }).lean(),
      SupplierPayment.find({ supplier: supplier._id }).sort({ date: -1 }).lean(),
    ]);
    const ledger = [
      ...purchases.map((p) => ({ kind: "purchase" as const, id: String(p._id), date: p.date, amount: p.total, ref: p.invoiceNumber })),
      ...payments.map((p) => ({ kind: "payment" as const, id: String(p._id), date: p.date, amount: p.amount, ref: p.reference })),
    ].sort((a, b) => (a.date < b.date ? 1 : -1));
    res.json({ supplier: await withBalance(supplier), ledger });
  });

  router.patch("/:id", requireStaffRole("Accountant"), async (req, res) => {
    const input = updateSchema.parse(req.body);
    const before = await Supplier.findById(req.params.id);
    if (!before) throw new HttpError(404, "Supplier not found");
    const supplier = await Supplier.findByIdAndUpdate(req.params.id, input, { new: true, runValidators: true });
    if (!supplier) throw new HttpError(404, "Supplier not found");
    await writeAudit("supplier", String(supplier._id), "update", res.locals.user, before.toObject(), input);
    res.json({ supplier: await withBalance(supplier) });
  });

  router.post("/:id/status", requireStaffRole("Accountant"), async (req, res) => {
    const { status } = statusSchema.parse(req.body);
    const before = await Supplier.findById(req.params.id);
    if (!before) throw new HttpError(404, "Supplier not found");
    const supplier = await Supplier.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!supplier) throw new HttpError(404, "Supplier not found");
    await writeAudit("supplier", String(supplier._id), "status", res.locals.user, { status: before.status }, { status });
    res.json({ supplier: await withBalance(supplier) });
  });

  return router;
}
