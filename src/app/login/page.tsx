import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <p className="mb-1 text-sm text-foreground/70">KN Chips ERP</p>
        <h1 className="mb-6 text-2xl font-semibold">Sign in</h1>
        <LoginForm />
      </div>
    </main>
  );
}
