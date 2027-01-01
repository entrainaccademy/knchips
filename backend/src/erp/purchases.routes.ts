import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireStaffRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { Supplier } from "./models/supplier.js";
import { RawMaterial } from "./models/rawMaterial.js";
import { Purchase } from "./models/purchase.js";
import { recordRawMaterialMovement } from "./services/stock.js";
import { writeAudit } from "./services/audit.js";

const lineSchema = z.object({
  materialId: z.string().min(1),
  qty: z.number().positive(),
  rate: z.number().min(0),
});
const createSchema = z.object({
  supplierId: z.string().min(1),
  invoiceNumber: z.string().trim().max(100).optional(),
  date: z.string().trim().min(1),
  lines: z.array(lineSchema).min(1, "Add at least one material line"),
});

export function purchasesRoutes() {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res) => {
    const { supplier, from, to } = req.query as { supplier?: string; from?: string; to?: string };
    const filter: Record<string, unknown> = {};
    if (supplier) filter.supplier = supplier;
    if (from || to) filter.date = { ...(from ? { $gte: from } : {}), ...(to ? { $lte: to } : {}) };
    const purchases = await Purchase.find(filter).sort({ date: -1, createdAt: -1 }).lean();
    res.json({ purchases: purchases.map((p) => ({ ...p, id: String(p._id) })) });
  });

  router.get("/:id", async (req, res) => {
    const purchase = await Purchase.findById(req.params.id).lean();
    if (!purchase) throw new HttpError(404, "Purchase not found");
    res.json({ purchase: { ...purchase, id: String(purchase._id) } });
  });

  router.post("/", requireStaffRole("Accountant"), async (req, res) => {
    const input = createSchema.parse(req.body);
    const supplier = await Supplier.findById(input.supplierId);
    if (!supplier || supplier.status !== "active") throw new HttpError(404, "Supplier not found or not active");

    const lines = [];
    for (const line of input.lines) {
      const material = await RawMaterial.findById(line.materialId);
      if (!material || material.status !== "active") throw new HttpError(404, "Raw material not found or not active");
      const amount = line.qty * line.rate;
      lines.push({ material: material._id, materialName: material.name, qty: line.qty, unit: material.unit, rate: line.rate, amount });
    }
    const total = lines.reduce((sum, l) => sum + l.amount, 0);

    const purchase = await Purchase.create({
      supplier: supplier._id,
      supplierName: supplier.name,
      invoiceNumber: input.invoiceNumber,
      date: input.date,
      lines,
      total,
      createdBy: res.locals.user.name,
    });

    for (const line of lines) {
      await recordRawMaterialMovement({
        materialId: String(line.material),
        type: "purchase",
        qty: line.qty,
        refType: "purchase",
        refId: String(purchase._id),
        date: input.date,
        user: res.locals.user,
      });
      const avgCost = await weightedAvgCost(String(line.material), line.qty, line.rate);
      await RawMaterial.findByIdAndUpdate(line.material, { $set: { lastCost: line.rate, avgCost } });
    }

    await writeAudit("purchase", String(purchase._id), "create", res.locals.user, null, purchase.toObject());
    res.status(201).json({ purchase: { ...purchase.toObject(), id: String(purchase._id) } });
  });

  return router;
}

async function weightedAvgCost(materialId: string, newQty: number, newRate: number) {
  const material = await RawMaterial.findById(materialId);
  if (!material) return newRate;
  const priorQty = material.stock - newQty;
  if (priorQty <= 0) return newRate;
  const priorValue = priorQty * material.avgCost;
  return (priorValue + newQty * newRate) / material.stock;
}
