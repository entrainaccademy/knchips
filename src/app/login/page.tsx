import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const features = [
  ["Suppliers & purchases", "Track stock, costs and supplier balances in one place."],
  ["Manufacturing", "Plan batches from BOMs and follow yield end to end."],
  ["Distribution & finance", "Shop orders, deliveries, collections and settlements."],
];

export default function LoginPage() {
  return (
    <main className="flex flex-1">
      <section className="relative hidden flex-1 flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0f3d7a] to-[#1a56b0] p-10 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-[10px] bg-white/15 text-lg font-black">KN</div>
          <div>
            <p className="text-lg font-semibold leading-tight">KN Chips</p>
            <p className="text-[10px] font-bold tracking-[1.7px] text-white/70">OPERATIONS ERP</p>
          </div>
        </div>
        <div className="max-w-md">
          <h2 className="mb-6 text-3xl font-semibold tracking-tight">Run every stage of production and delivery from one system.</h2>
          <ul className="space-y-5">
            {features.map(([title, desc]) => (
              <li key={title} className="flex gap-3">
                <span aria-hidden className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/15 text-xs">✓</span>
                <div>
                  <p className="font-medium">{title}</p>
                  <p className="text-sm text-white/70">{desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-white/50">© {new Date().getFullYear()} KN Chips. Internal use only.</p>
      </section>
      <section className="flex flex-1 items-center justify-center bg-background p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="grid h-10 w-10 place-items-center rounded-[10px] bg-blue-600 text-lg font-black text-white">KN</div>
            <div>
              <p className="font-semibold leading-tight">KN Chips</p>
              <p className="text-[10px] font-bold tracking-[1.7px] text-foreground/60">OPERATIONS ERP</p>
            </div>
          </div>
          <h1 className="mb-1 text-2xl font-semibold tracking-tight">Welcome back</h1>
          <p className="mb-6 text-sm text-foreground/60">Sign in to your KN Chips ERP account.</p>
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
