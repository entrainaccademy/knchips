import type { CookieOptions, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const SESSION_COOKIE = "kn_chip_session";

const maxAgeSeconds = Math.round(env.SESSION_DAYS * 24 * 60 * 60);
const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: env.NODE_ENV === "production",
  path: "/",
};

export function startSession(res: Response, userId: string, cookieName: string = SESSION_COOKIE) {
  const token = jwt.sign({}, env.JWT_SECRET, {
    algorithm: "HS256",
    subject: userId,
    expiresIn: maxAgeSeconds,
  });
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: maxAgeSeconds * 1000 });
}

export function endSession(res: Response, cookieName: string = SESSION_COOKIE) {
  res.clearCookie(cookieName, cookieOptions);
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
