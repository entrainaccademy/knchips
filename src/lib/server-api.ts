import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { User } from "./types";

const backendUrl = process.env.BACKEND_URL ?? "http://127.0.0.1:4000";

/** Calls the backend as the current user. Use inside a <Suspense> boundary. */
export async function apiGet<T>(path: string): Promise<T> {
  const cookieHeader = (await cookies()).toString();
  const res = await fetch(`${backendUrl}/api${path}`, { headers: { Cookie: cookieHeader } });
  if (res.status === 401) redirect("/login");
  if (!res.ok) throw new Error(`API ${path} failed with ${res.status}`);
  return res.json();
}

export const getCurrentUser = cache(async () => {
  const { user } = await apiGet<{ user: User }>("/auth/me");
  return user;
});
