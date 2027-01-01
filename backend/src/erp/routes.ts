import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { env } from "../config/env.js";
import { ErpWorkspace } from "./model.js";
import { seed } from "./seed.js";

const keys = Object.keys(seed);
const row = z.record(z.string().max(80), z.union([z.string().max(5000), z.number().finite()])).superRefine((value, ctx) => {
  for (const key of Object.keys(value)) {
    if (key.startsWith("$") || key.includes(".") || ["__proto__", "constructor", "prototype"].includes(key)) {
      ctx.addIssue({ code: "custom", message: "Invalid ERP field name" });
    }
  }
});
const dataSchema = z.record(z.string(), z.array(row).max(10000)).superRefine((data, ctx) => {
  if (Object.keys(data).length !== keys.length || keys.some(key => !(key in data))) {
    ctx.addIssue({ code: "custom", message: "Incomplete ERP data" });
  }
  for (const key of Object.keys(data)) {
    if (!keys.includes(key)) ctx.addIssue({ code: "custom", message: `Unknown ERP section: ${key}` });
  }
});
const updateSchema = z.object({ version: z.number().int().positive(), data: dataSchema });
const demoResetAllowed = env.NODE_ENV !== "production" && env.ERP_SEED_DEMO === "true";
const initialData = demoResetAllowed ? seed : Object.fromEntries(keys.map(key => [key, []]));

/**
 * Earlier versions of this workspace kept modules (suppliers, products, orders, ...) here that
 * have since moved to their own collections. A document created before such a move still carries
 * those retired keys, and a document from before a newer key existed is missing it. Either would
 * make the strict PUT validation below reject the very data GET just handed back. Reconcile the
 * stored document to exactly today's key set once, lazily, the first time it's read.
 */
async function normalize(doc: { version: number; data: unknown } | null) {
  if (!doc) return doc;
  const data = doc.data as Record<string, unknown[]>;
  const currentKeys = Object.keys(data ?? {});
  const isStale = currentKeys.length !== keys.length || currentKeys.some(key => !keys.includes(key)) || keys.some(key => !(key in data));
  if (!isStale) return doc;
  const reconciled = Object.fromEntries(keys.map(key => [key, data?.[key] ?? []]));
  const updated = await ErpWorkspace.findOneAndUpdate(
    { key: "main", version: doc.version },
    { $set: { data: reconciled }, $inc: { version: 1 } },
    { returnDocument: "after" },
  ).lean();
  return updated ?? doc;
}

async function workspace() {
  let doc;
  try {
    doc = await ErpWorkspace.findOneAndUpdate(
      { key: "main" },
      { $setOnInsert: { key: "main", version: 1, data: initialData } },
      { upsert: true, returnDocument: "after" },
    ).lean();
  } catch (err) {
    if ((err as { code?: number }).code !== 11000) throw err;
    doc = await ErpWorkspace.findOne({ key: "main" }).lean();
  }
  return normalize(doc);
}

export function erpRoutes() {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (_req, res) => {
    const doc = await workspace();
    if (!doc) throw new HttpError(500, "ERP workspace unavailable");
    res.set("Cache-Control", "no-store").json({ version: doc.version, data: doc.data, demoResetAllowed });
  });

  router.put("/", async (req, res) => {
    const { version, data } = updateSchema.parse(req.body);
    await workspace();
    const doc = await ErpWorkspace.findOneAndUpdate(
      { key: "main", version },
      { $set: { data }, $inc: { version: 1 } },
      { returnDocument: "after", runValidators: true },
    ).lean();
    if (!doc) throw new HttpError(409, "ERP data changed in another session. Reload and try again.");
    res.set("Cache-Control", "no-store").json({ version: doc.version, data: doc.data, demoResetAllowed });
  });

  router.post("/reset", requireRole("admin"), async (_req, res) => {
    if (!demoResetAllowed) throw new HttpError(404, "Not found");
    await workspace();
    const doc = await ErpWorkspace.findOneAndUpdate(
      { key: "main" },
      { $set: { data: seed }, $inc: { version: 1 } },
      { returnDocument: "after" },
    ).lean();
    if (!doc) throw new HttpError(500, "ERP workspace unavailable");
    res.json({ version: doc.version, data: doc.data });
  });

  return router;
}
