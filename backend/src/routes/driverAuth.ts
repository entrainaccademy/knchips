import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { requireDriverAuth, DRIVER_SESSION_COOKIE } from "../middleware/driverAuth.js";
import { HttpError } from "../middleware/errors.js";
import { Driver, toPublicDriver } from "../models/Driver.js";
import { verifyPassword } from "../utils/password.js";
import { endSession, startSession } from "../utils/session.js";

const loginSchema = z.object({
  phone: z.string().trim().min(1, "Enter your phone number"),
  pin: z.string().min(1, "Enter your PIN"),
});

export function driverAuthRoutes() {
  const router = Router();

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many attempts. Try again in 15 minutes." },
  });

  router.post("/login", loginLimiter, async (req, res) => {
    const { phone, pin } = loginSchema.parse(req.body);
    const driver = await Driver.findOne({ phone }).select("+pinHash");
    const valid = await verifyPassword(pin, driver?.pinHash);
    if (!driver || !valid || driver.status !== "active") throw new HttpError(401, "Wrong phone number or PIN");
    startSession(res, String(driver._id), DRIVER_SESSION_COOKIE, true);
    res.json({ driver: toPublicDriver(driver) });
  });

  router.post("/logout", (_req, res) => {
    endSession(res, DRIVER_SESSION_COOKIE, true);
    res.status(204).end();
  });

  router.get("/me", requireDriverAuth, (_req, res) => {
    res.json({ driver: toPublicDriver(res.locals.driver) });
  });

  return router;
}
