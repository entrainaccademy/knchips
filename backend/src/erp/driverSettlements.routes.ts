import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireStaffRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { Collection } from "./models/collection.js";
import { DriverSettlement } from "./models/driverSettlement.js";
import { writeAudit } from "./services/audit.js";

const createSchema = z.object({
  driverName: z.string().trim().min(1).max(100),
  date: z.string().trim().min(1),
  closingStock: z.number().min(0).optional(),
  cashHandedOver: z.number().min(0),
  digitalReceipts: z.number().min(0),
});

export function driverSettlementsRoutes() {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (_req, res) => {
    const settlements = await DriverSettlement.find().sort({ createdAt: -1 }).lean();
    res.json({ settlements: settlements.map((s) => ({ ...s, id: String(s._id) })) });
  });

  router.post("/", requireStaffRole("Accountant"), async (req, res) => {
    const input = createSchema.parse(req.body);
    const unsettled = await Collection.find({ driverName: input.driverName, settlement: { $exists: false } });
    const cashCollected = unsettled.filter((c) => c.method === "Cash").reduce((sum, c) => sum + c.amount, 0);
    const digitalCollected = unsettled.filter((c) => c.method !== "Cash").reduce((sum, c) => sum + c.amount, 0);

    const settlement = await DriverSettlement.create({
      driverName: input.driverName,
      date: input.date,
      closingStock: input.closingStock,
      cashHandedOver: input.cashHandedOver,
      digitalReceipts: input.digitalReceipts,
      cashCollected,
      digitalCollected,
      cashVariance: input.cashHandedOver - cashCollected,
      digitalVariance: input.digitalReceipts - digitalCollected,
      collectionIds: unsettled.map((c) => c._id),
      createdBy: res.locals.user.name,
    });
    await writeAudit("driverSettlement", String(settlement._id), "create", res.locals.user, null, settlement.toObject());
    res.status(201).json({ settlement: { ...settlement.toObject(), id: String(settlement._id) } });
  });

  router.post("/:id/approve", requireStaffRole("Accountant"), async (req, res) => {
    const settlement = await DriverSettlement.findById(req.params.id);
    if (!settlement) throw new HttpError(404, "Settlement not found");
    if (settlement.status !== "pending") throw new HttpError(400, "Settlement already reviewed");
    await Collection.updateMany({ _id: { $in: settlement.collectionIds } }, { $set: { settlement: settlement._id } });
    settlement.status = "approved";
    await settlement.save();
    await writeAudit("driverSettlement", String(settlement._id), "approve", res.locals.user, null, null);
    res.json({ settlement: { ...settlement.toObject(), id: String(settlement._id) } });
  });

  router.post("/:id/reject", requireStaffRole("Accountant"), async (req, res) => {
    const settlement = await DriverSettlement.findById(req.params.id);
    if (!settlement) throw new HttpError(404, "Settlement not found");
    if (settlement.status !== "pending") throw new HttpError(400, "Settlement already reviewed");
    settlement.status = "rejected";
    await settlement.save();
    await writeAudit("driverSettlement", String(settlement._id), "reject", res.locals.user, null, null);
    res.json({ settlement: { ...settlement.toObject(), id: String(settlement._id) } });
  });

  return router;
}
