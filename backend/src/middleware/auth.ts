import type { RequestHandler } from "express";
import { User, type Role, type StaffRole, type UserDoc } from "../models/User.js";
import { readSession, SESSION_COOKIE } from "../utils/session.js";
import { HttpError } from "./errors.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- how Express types are extended
  namespace Express {
    interface Locals {
      user: UserDoc;
    }
  }
}

/** Loads the user on every request, so role changes and deactivation apply immediately. */
export const requireAuth: RequestHandler = async (req, res, next) => {
  const userId = readSession(req.cookies?.[SESSION_COOKIE]);
  const user = userId ? await User.findById(userId) : null;
  if (!user?.active) throw new HttpError(401, "Please sign in");
  res.locals.user = user;
  next();
};

export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (_req, res, next) => {
    if (!roles.includes(res.locals.user.role)) throw new HttpError(403, "You don't have access to this");
    next();
  };

/**
 * Gates a mutating action to specific staff roles. "Super Admin" and the base "admin" account
 * role always pass, matching the nav-level access the UI already implies for them.
 */
export const requireStaffRole =
  (...roles: StaffRole[]): RequestHandler =>
  (_req, res, next) => {
    const user = res.locals.user;
    if (user.role === "admin" || user.staffRole === "Super Admin" || roles.includes(user.staffRole as StaffRole)) {
      next();
      return;
    }
    throw new HttpError(403, "Your role doesn't have access to this action");
  };
