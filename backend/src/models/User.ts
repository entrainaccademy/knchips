import { model, Schema, type HydratedDocument, type InferSchemaType } from "mongoose";

export const ROLES = ["admin", "staff"] as const;
export type Role = (typeof ROLES)[number];

export const STAFF_ROLES = ["Super Admin", "Admin", "Production Staff", "Warehouse Staff", "Accountant"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: "staff", required: true },
    staffRole: { type: String, enum: STAFF_ROLES, default: "Super Admin", required: true },
    active: { type: Boolean, default: true, required: true },
  },
  { timestamps: true },
);

export type UserDoc = HydratedDocument<InferSchemaType<typeof userSchema>>;
export const User = model("User", userSchema);

export function toPublicUser(user: UserDoc) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    staffRole: user.staffRole,
    active: user.active,
    createdAt: user.createdAt,
  };
}
