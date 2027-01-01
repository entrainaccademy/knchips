import type { CookieOptions, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const SESSION_COOKIE = "kn_chip_session";

// Only the driver app is ever meant to be called cross-origin (see app.ts); the staff app always
// goes through a same-origin rewrite proxy. Until DRIVER_APP_ORIGINS names a real domain, the
// driver cookie stays "lax" like the staff one. SameSite=None requires Secure, so once it's on,
// force Secure regardless of NODE_ENV — this mode only makes sense behind HTTPS anyway.
const driverAppConfigured = Boolean(env.DRIVER_APP_ORIGINS?.trim());

const maxAgeSeconds = Math.round(env.SESSION_DAYS * 24 * 60 * 60);
const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: env.NODE_ENV === "production",
  path: "/",
};
const crossSiteCookieOptions: CookieOptions = { ...cookieOptions, sameSite: "none", secure: true };

export function startSession(res: Response, userId: string, cookieName: string = SESSION_COOKIE, crossSite = false) {
  const token = jwt.sign({}, env.JWT_SECRET, {
    algorithm: "HS256",
    subject: userId,
    expiresIn: maxAgeSeconds,
  });
  const options = crossSite && driverAppConfigured ? crossSiteCookieOptions : cookieOptions;
  res.cookie(cookieName, token, { ...options, maxAge: maxAgeSeconds * 1000 });
}

export function endSession(res: Response, cookieName: string = SESSION_COOKIE, crossSite = false) {
  const options = crossSite && driverAppConfigured ? crossSiteCookieOptions : cookieOptions;
  res.clearCookie(cookieName, options);
}

export function readSession(token: unknown): string | null {
  if (typeof token !== "string") return null;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
    return typeof payload === "object" && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
}
