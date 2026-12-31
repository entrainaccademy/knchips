import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { User } from "../models/User.js";

export function dashboardRoutes() {
  const router = Router();

  router.get("/", requireAuth, async (_req, res) => {
    const [totalUsers, activeUsers, admins] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ active: true }),
      User.countDocuments({ active: true, role: "admin" }),
    ]);
    res.json({ totalUsers, activeUsers, admins });
  });

  return router;
}
