import type { RequestHandler } from "express";
import { User, type Role, type UserDoc } from "../models/User.js";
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
