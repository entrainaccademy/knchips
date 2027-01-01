import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireStaffRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { Bom } from "./models/bom.js";
import { Batch } from "./models/batch.js";
import { recordRawMaterialMovement } from "./services/stock.js";
import { writeAudit } from "./services/audit.js";

const createSchema = z.object({
  productId: z.string().min(1),
  productName: z.string().trim().min(1).max(200),
  plannedQty: z.number().positive(),
  date: z.string().trim().min(1),
});
const issueLineSchema = z.object({ materialId: z.string().min(1), qty: z.number().positive() });
const issueSchema = z.object({ lines: z.array(issueLineSchema).min(1, "Add at least one material line") });
const completeSchema = z.object({
  actualOutput: z.number().min(0),
  rejectedQty: z.number().min(0).optional(),
  rejectReason: z.string().trim().max(300).optional(),
});

async function suggestedLines(productId: string, plannedQty: number) {
  const bom = await Bom.findOne({ productId }).lean();
  if (!bom) return [];
  return bom.lines.map((l) => ({ materialId: String(l.material), materialName: l.materialName, unit: l.unit, qty: l.qtyPerUnit * plannedQty }));
}

export function batchesRoutes() {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (_req, res) => {
    const batches = await Batch.find().sort({ createdAt: -1 }).lean();
    res.json({ batches: batches.map((b) => ({ ...b, id: String(b._id) })) });
  });

  router.get("/:id", async (req, res) => {
    const batch = await Batch.findById(req.params.id).lean();
    if (!batch) throw new HttpError(404, "Batch not found");
    const suggested = batch.status === "planned" ? await suggestedLines(batch.productId, batch.plannedQty) : [];
    res.json({ batch: { ...batch, id: String(batch._id) }, suggestedLines: suggested });
  });

  router.post("/", requireStaffRole("Production Staff"), async (req, res) => {
    const input = createSchema.parse(req.body);
    const batch = await Batch.create({ ...input, createdBy: res.locals.user.name });
    await writeAudit("batch", String(batch._id), "create", res.locals.user, null, input);
    const suggested = await suggestedLines(input.productId, input.plannedQty);
    res.status(201).json({ batch: { ...batch.toObject(), id: String(batch._id) }, suggestedLines: suggested });
  });

  router.post("/:id/issue", requireStaffRole("Production Staff"), async (req, res) => {
    const input = issueSchema.parse(req.body);
    const batch = await Batch.findById(req.params.id);
    if (!batch) throw new HttpError(404, "Batch not found");
    if (batch.status !== "planned") throw new HttpError(400, "Materials were already issued for this batch");

    const lines = [];
    for (const line of input.lines) {
      const material = await recordRawMaterialMovement({
        materialId: line.materialId,
        type: "issue",
        qty: -line.qty,
        refType: "batch",
        refId: String(batch._id),
        date: batch.date,
        user: res.locals.user,
      });
      lines.push({ material: material._id, materialName: material.name, qty: line.qty, unit: material.unit, costAtIssue: material.avgCost });
    }
    batch.set({
      lines,
      materialCost: lines.reduce((sum, l) => sum + l.qty * l.costAtIssue, 0),
      status: "issued",
    });
    await batch.save();
    await writeAudit("batch", String(batch._id), "issue", res.locals.user, null, input);
    res.json({ batch: { ...batch.toObject(), id: String(batch._id) } });
  });

  router.post("/:id/complete", requireStaffRole("Production Staff"), async (req, res) => {
    const input = completeSchema.parse(req.body);
    const batch = await Batch.findById(req.params.id);
    if (!batch) throw new HttpError(404, "Batch not found");
    if (batch.status !== "issued") throw new HttpError(400, "Issue materials before completing the batch");
    batch.status = "completed";
    batch.actualOutput = input.actualOutput;
    batch.rejectedQty = input.rejectedQty ?? 0;
    batch.rejectReason = input.rejectReason;
    await batch.save();
    await writeAudit("batch", String(batch._id), "complete", res.locals.user, null, input);
    res.json({ batch: { ...batch.toObject(), id: String(batch._id) } });
  });

  return router;
}
