import { Router } from "express";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { HttpError } from "../middleware/errors.js";
import { ROLES, STAFF_ROLES, toPublicUser, User } from "../models/User.js";
import { hashPassword, passwordSchema } from "../utils/password.js";

const createSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(100),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")),
  password: passwordSchema,
  role: z.enum(ROLES).default("staff"),
  staffRole: z.enum(STAFF_ROLES).default("Super Admin"),
});

const updateSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(100).optional(),
  role: z.enum(ROLES).optional(),
  staffRole: z.enum(STAFF_ROLES).optional(),
  active: z.boolean().optional(),
});

export function userRoutes() {
  const router = Router();
  router.use(requireAuth, requireRole("admin"));

  router.get("/", async (_req, res) => {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ users: users.map(toPublicUser) });
  });

  router.post("/", async (req, res) => {
    const { password, ...fields } = createSchema.parse(req.body);
    try {
      const user = await User.create({ ...fields, passwordHash: await hashPassword(password) });
      res.status(201).json({ user: toPublicUser(user) });
    } catch (err) {
      if ((err as { code?: number }).code === 11000) {
        throw new HttpError(409, "That email is already in use");
      }
      throw err;
    }
  });

  router.patch("/:id", async (req, res) => {
    const { id } = req.params;
    if (!isValidObjectId(id)) throw new HttpError(404, "User not found");
    const changes = updateSchema.parse(req.body);
    // Keeps at least one working admin: nobody can lock themselves out.
    const isSelf = id === String(res.locals.user._id);
    if (isSelf && (changes.active === false || (changes.role && changes.role !== "admin"))) {
      throw new HttpError(400, "You can't remove your own admin access");
    }
    const user = await User.findByIdAndUpdate(id, changes, { returnDocument: "after", runValidators: true });
    if (!user) throw new HttpError(404, "User not found");
    res.json({ user: toPublicUser(user) });
  });

  return router;
}
