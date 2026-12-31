import type { Metadata } from "next";
import { Suspense } from "react";
import { apiGet } from "@/lib/server-api";
import type { DashboardStats } from "@/lib/types";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">Dashboard</h1>
      <Suspense fallback={<p className="text-sm text-foreground/70">Loading…</p>}>
        <Stats />
      </Suspense>
    </>
  );
}

async function Stats() {
  const stats = await apiGet<DashboardStats>("/dashboard");
  const items = [
    ["Users", stats.totalUsers],
    ["Active", stats.activeUsers],
    ["Admins", stats.admins],
  ] as const;
  return (
    <dl className="grid gap-4 sm:grid-cols-3">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-lg border border-foreground/15 p-4">
          <dt className="text-sm text-foreground/70">{label}</dt>
          <dd className="mt-1 text-3xl font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
