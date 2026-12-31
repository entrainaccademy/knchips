import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { toPublicUser, User } from "../models/User.js";
import { verifyPassword } from "../utils/password.js";
import { endSession, startSession } from "../utils/session.js";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, "Enter your email"),
  password: z.string().min(1, "Enter your password"),
});

export function authRoutes() {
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
    const { email, password } = loginSchema.parse(req.body);
    const user = await User.findOne({ email }).select("+passwordHash");
    const valid = await verifyPassword(password, user?.passwordHash);
    if (!user || !valid || !user.active) throw new HttpError(401, "Wrong email or password");
    startSession(res, String(user._id));
    res.json({ user: toPublicUser(user) });
  });

  router.post("/logout", (_req, res) => {
    endSession(res);
    res.status(204).end();
  });

  router.get("/me", requireAuth, (_req, res) => {
    res.json({ user: toPublicUser(res.locals.user) });
  });

  return router;
}
