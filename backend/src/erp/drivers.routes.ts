import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireStaffRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { Driver, DRIVER_STATUSES, toPublicDriver } from "../models/Driver.js";
import { hashPassword, pinSchema } from "../utils/password.js";
import { writeAudit } from "./services/audit.js";

const createSchema = z.object({
  name: z.string().trim().min(1).max(100),
  phone: z.string().trim().min(1).max(30),
  pin: pinSchema,
  vehicle: z.string().trim().max(50).optional(),
  route: z.string().trim().max(100).optional(),
  licenseNumber: z.string().trim().max(50).optional(),
});
const updateSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  vehicle: z.string().trim().max(50).optional(),
  route: z.string().trim().max(100).optional(),
  licenseNumber: z.string().trim().max(50).optional(),
  status: z.enum(DRIVER_STATUSES).optional(),
});
const resetPinSchema = z.object({ pin: pinSchema });

export function driversRoutes() {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (_req, res) => {
    const drivers = await Driver.find().sort({ name: 1 });
    res.json({ drivers: drivers.map(toPublicDriver) });
  });

  router.post("/", requireStaffRole("Warehouse Staff"), async (req, res) => {
    const input = createSchema.parse(req.body);
    let driver;
    try {
      driver = await Driver.create({
        name: input.name,
        phone: input.phone,
        vehicle: input.vehicle,
        route: input.route,
        licenseNumber: input.licenseNumber,
        pinHash: await hashPassword(input.pin),
      });
    } catch (err) {
      if ((err as { code?: number }).code === 11000) throw new HttpError(409, "That phone number is already in use");
      throw err;
    }
    await writeAudit("driver", String(driver._id), "create", res.locals.user, null, { ...input, pin: undefined });
    res.status(201).json({ driver: toPublicDriver(driver) });
  });

  router.patch("/:id", requireStaffRole("Warehouse Staff"), async (req, res) => {
    const input = updateSchema.parse(req.body);
    const before = await Driver.findById(req.params.id);
    if (!before) throw new HttpError(404, "Driver not found");
    const driver = await Driver.findByIdAndUpdate(req.params.id, input, { new: true, runValidators: true });
    if (!driver) throw new HttpError(404, "Driver not found");
    await writeAudit("driver", String(driver._id), "update", res.locals.user, before.toObject(), input);
    res.json({ driver: toPublicDriver(driver) });
  });

  router.post("/:id/reset-pin", requireStaffRole("Warehouse Staff"), async (req, res) => {
    const { pin } = resetPinSchema.parse(req.body);
    const driver = await Driver.findByIdAndUpdate(req.params.id, { pinHash: await hashPassword(pin) }, { new: true });
    if (!driver) throw new HttpError(404, "Driver not found");
    await writeAudit("driver", String(driver._id), "reset-pin", res.locals.user, null, null);
    res.json({ driver: toPublicDriver(driver) });
  });

  return router;
}
