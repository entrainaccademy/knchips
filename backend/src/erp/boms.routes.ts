import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireStaffRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { RawMaterial } from "./models/rawMaterial.js";
import { Bom } from "./models/bom.js";
import { writeAudit } from "./services/audit.js";

const lineSchema = z.object({ materialId: z.string().min(1), qtyPerUnit: z.number().positive() });
const putSchema = z.object({
  productName: z.string().trim().min(1).max(200),
  lines: z.array(lineSchema),
});

export function bomsRoutes() {
  const router = Router();
  router.use(requireAuth);

  router.get("/:productId", async (req, res) => {
    const bom = await Bom.findOne({ productId: req.params.productId }).lean();
    res.json({ bom: bom ? { ...bom, id: String(bom._id) } : { productId: req.params.productId, lines: [] } });
  });

  router.put("/:productId", requireStaffRole("Production Staff"), async (req, res) => {
    const input = putSchema.parse(req.body);
    const lines = [];
    for (const line of input.lines) {
      const material = await RawMaterial.findById(line.materialId);
      if (!material || material.status !== "active") throw new HttpError(404, "Raw material not found or not active");
      lines.push({ material: material._id, materialName: material.name, qtyPerUnit: line.qtyPerUnit, unit: material.unit });
    }
    const before = await Bom.findOne({ productId: req.params.productId });
    const bom = await Bom.findOneAndUpdate(
      { productId: req.params.productId },
      { $set: { productName: input.productName, lines } },
      { new: true, upsert: true },
    );
    await writeAudit("bom", String(req.params.productId), before ? "update" : "create", res.locals.user, before?.toObject() ?? null, input);
    res.json({ bom: { ...bom.toObject(), id: String(bom._id) } });
  });

  return router;
}
