import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireStaffRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { Shop } from "./models/shop.js";
import { Collection, COLLECTION_METHODS } from "./models/collection.js";
import { computeShopBalance } from "./services/shopBalance.js";
import { writeAudit } from "./services/audit.js";

const createSchema = z.object({
  shopId: z.string().min(1),
  amount: z.number().positive(),
  method: z.enum(COLLECTION_METHODS),
  date: z.string().trim().min(1),
  reference: z.string().trim().max(100).optional(),
});

export function collectionsRoutes() {
  const router = Router();
  router.use(requireAuth);

  router.get("/", async (req, res) => {
    const { shop } = req.query as { shop?: string };
    const filter: Record<string, unknown> = shop ? { shop } : {};
    const collections = await Collection.find(filter).sort({ date: -1, createdAt: -1 }).lean();
    res.json({ collections: collections.map((c) => ({ ...c, id: String(c._id) })) });
  });

  router.post("/", requireStaffRole("Accountant"), async (req, res) => {
    const input = createSchema.parse(req.body);
    const shop = await Shop.findById(input.shopId);
    if (!shop) throw new HttpError(404, "Shop not found");
    const balance = await computeShopBalance(String(shop._id), shop.openingBalance);
    if (input.amount > balance) throw new HttpError(400, "Amount must be within the outstanding balance");

    const collection = await Collection.create({
      shop: shop._id,
      shopName: shop.name,
      driverName: shop.driverName,
      amount: input.amount,
      method: input.method,
      date: input.date,
      reference: input.reference,
      createdBy: res.locals.user.name,
    });
    await writeAudit("collection", String(collection._id), "create", res.locals.user, null, collection.toObject());
    res.status(201).json({ collection: { ...collection.toObject(), id: String(collection._id) } });
  });

  return router;
}
