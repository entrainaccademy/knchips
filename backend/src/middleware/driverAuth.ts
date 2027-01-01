import type { RequestHandler } from "express";
import { Driver, type DriverDoc } from "../models/Driver.js";
import { readSession } from "../utils/session.js";
import { HttpError } from "./errors.js";

export const DRIVER_SESSION_COOKIE = "kn_chip_driver_session";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- how Express types are extended
  namespace Express {
    interface Locals {
      driver: DriverDoc;
    }
  }
}

/** Loads the signed-in driver on every request, separate from the staff/admin session. */
export const requireDriverAuth: RequestHandler = async (req, res, next) => {
  const driverId = readSession(req.cookies?.[DRIVER_SESSION_COOKIE]);
  const driver = driverId ? await Driver.findById(driverId) : null;
  if (!driver || driver.status !== "active") throw new HttpError(401, "Please sign in");
  res.locals.driver = driver;
  next();
};
