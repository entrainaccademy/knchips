import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireStaffRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { Supplier } from "./models/supplier.js";
import { SupplierPayment, SUPPLIER_PAYMENT_METHODS } from "./models/supplierPayment.js";
import { computeBalance } from "./services/supplierBalance.js";
import { writeAudit } from "./services/audit.js";

const createSchema = z.object({
  supplierId: z.string().min(1),
  amount: z.number().positive(),
  method: z.enum(SUPPLIER_PAYMENT_METHODS),
  date: z.string().trim().min(1),
  reference: z.string().trim().max(100).optional(),
});

export function supplierPaymentsRoutes() {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res) => {
    const { supplier } = req.query as { supplier?: string };
    const filter: Record<string, unknown> = supplier ? { supplier } : {};
    const payments = await SupplierPayment.find(filter).sort({ date: -1, createdAt: -1 }).lean();
    res.json({ payments: payments.map((p) => ({ ...p, id: String(p._id) })) });
  });

  router.post("/", requireStaffRole("Accountant"), async (req, res) => {
    const input = createSchema.parse(req.body);
    const supplier = await Supplier.findById(input.supplierId);
    if (!supplier) throw new HttpError(404, "Supplier not found");
    const balance = await computeBalance(String(supplier._id), supplier.openingBalance);
    if (input.amount > balance) throw new HttpError(400, "Amount must be within the outstanding balance");

    const payment = await SupplierPayment.create({
      supplier: supplier._id,
      supplierName: supplier.name,
      amount: input.amount,
      method: input.method,
      date: input.date,
      reference: input.reference,
      createdBy: res.locals.user.name,
    });
    await writeAudit("supplierPayment", String(payment._id), "create", res.locals.user, null, payment.toObject());
    res.status(201).json({ payment: { ...payment.toObject(), id: String(payment._id) } });
  });

  return router;
}
