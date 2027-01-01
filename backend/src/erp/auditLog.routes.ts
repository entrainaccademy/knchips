import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { AuditLog } from "./models/auditLog.js";

export function auditLogRoutes() {
  const router = Router();
  router.use(requireAuth, requireRole("admin"));

  router.get("/", async (req, res) => {
    const { entity, entityId } = req.query as { entity?: string; entityId?: string };
    const filter: Record<string, unknown> = {};
    if (entity) filter.entity = entity;
    if (entityId) filter.entityId = entityId;
    const entries = await AuditLog.find(filter).sort({ at: -1 }).limit(500).lean();
    res.json({ entries: entries.map((e) => ({ ...e, id: String(e._id) })) });
  });

  return router;
}
