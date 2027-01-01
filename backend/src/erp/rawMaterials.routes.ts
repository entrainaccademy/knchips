import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireStaffRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { RawMaterial, RAW_MATERIAL_STATUSES } from "./models/rawMaterial.js";
import { recordRawMaterialMovement, getRawMaterialLedger } from "./services/stock.js";
import { writeAudit } from "./services/audit.js";

const today = () => new Date().toISOString().slice(0, 10);

const createSchema = z.object({
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().max(100).optional(),
  unit: z.string().trim().min(1).max(20),
  reorderLevel: z.number().min(0).optional(),
  openingStock: z.number().min(0).optional(),
  cost: z.number().min(0).optional(),
});
const updateSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  category: z.string().trim().max(100).optional(),
  unit: z.string().trim().min(1).max(20).optional(),
  reorderLevel: z.number().min(0).optional(),
  status: z.enum(RAW_MATERIAL_STATUSES).optional(),
});
const adjustSchema = z.object({
  qty: z.number().refine((v) => v !== 0, "Quantity must not be zero"),
  reason: z.string().trim().min(1).max(300),
  date: z.string().trim().min(1).optional(),
});
const issueSchema = z.object({
  qty: z.number().positive(),
  refType: z.string().trim().max(50).optional(),
  refId: z.string().trim().max(50).optional(),
  date: z.string().trim().min(1).optional(),
});

export function rawMaterialsRoutes() {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res) => {
    const { status } = req.query as { status?: string };
    const filter: Record<string, unknown> = status ? { status } : {};
    const materials = await RawMaterial.find(filter).sort({ name: 1 });
    res.json({ materials: materials.map((m) => ({ ...m.toObject(), id: String(m._id) })) });
  });

  router.post("/", requireStaffRole("Production Staff", "Warehouse Staff"), async (req, res) => {
    const input = createSchema.parse(req.body);
    const material = await RawMaterial.create({
      name: input.name,
      category: input.category,
      unit: input.unit,
      reorderLevel: input.reorderLevel ?? 0,
      avgCost: input.cost ?? 0,
      lastCost: input.cost ?? 0,
    });
    if (input.openingStock) {
      await recordRawMaterialMovement({
        materialId: String(material._id),
        type: "opening",
        qty: input.openingStock,
        date: today(),
        user: res.locals.user,
      });
    }
    const saved = await RawMaterial.findById(material._id);
    await writeAudit("rawMaterial", String(material._id), "create", res.locals.user, null, input);
    res.status(201).json({ material: { ...saved!.toObject(), id: String(saved!._id) } });
  });

  router.patch("/:id", requireStaffRole("Production Staff", "Warehouse Staff"), async (req, res) => {
    const input = updateSchema.parse(req.body);
    const before = await RawMaterial.findById(req.params.id);
    if (!before) throw new HttpError(404, "Raw material not found");
    const material = await RawMaterial.findByIdAndUpdate(req.params.id, input, { new: true, runValidators: true });
    if (!material) throw new HttpError(404, "Raw material not found");
    await writeAudit("rawMaterial", String(material._id), "update", res.locals.user, before.toObject(), input);
    res.json({ material: { ...material.toObject(), id: String(material._id) } });
  });

  router.get("/:id/ledger", async (req, res) => {
    const material = await RawMaterial.findById(req.params.id);
    if (!material) throw new HttpError(404, "Raw material not found");
    const entries = await getRawMaterialLedger(req.params.id);
    res.json({ entries });
  });

  router.post("/:id/adjustments", requireStaffRole("Production Staff", "Warehouse Staff"), async (req, res) => {
    const input = adjustSchema.parse(req.body);
    const material = await recordRawMaterialMovement({
      materialId: String(req.params.id),
      type: "adjustment",
      qty: input.qty,
      reason: input.reason,
      date: input.date || today(),
      user: res.locals.user,
    });
    await writeAudit("rawMaterial", String(material._id), "adjustment", res.locals.user, null, input);
    res.json({ material: { ...material.toObject(), id: String(material._id) } });
  });

  router.post("/:id/issue", requireStaffRole("Production Staff", "Warehouse Staff"), async (req, res) => {
    const input = issueSchema.parse(req.body);
    const material = await recordRawMaterialMovement({
      materialId: String(req.params.id),
      type: "issue",
      qty: -input.qty,
      refType: input.refType,
      refId: input.refId,
      date: input.date || today(),
      user: res.locals.user,
    });
    await writeAudit("rawMaterial", String(material._id), "issue", res.locals.user, null, input);
    res.json({ material: { ...material.toObject(), id: String(material._id) } });
  });

  return router;
}
