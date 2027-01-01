import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#e7efe9] px-5 py-10 text-[#173d2c]">
      <div className="w-full max-w-[400px]">
        <div className="mb-10 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-lg bg-[#176245] text-base font-bold text-white">KN</div>
          <div>
            <p className="text-lg font-bold leading-tight">KN Chips</p>
            <p className="mt-0.5 text-sm text-[#65796c]">Operations ERP</p>
          </div>
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
        <p className="mb-8 mt-2 text-sm text-[#65796c]">Enter your account details to continue.</p>
        <LoginForm />
      </div>
    </main>
  );
}
