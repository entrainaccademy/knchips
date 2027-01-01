"use client";

import { useState, type FormEvent } from "react";
import { PasswordInput } from "@/components/password-input";
import { apiSend, messageOf } from "@/lib/client-api";

const loginInput = "h-12 w-full rounded-lg border border-[#cddbd0] bg-white px-4 text-base text-[#173d2c] outline-none placeholder:text-[#91a196] focus:border-[#176245] focus:ring-3 focus:ring-[#176245]/15";

export function LoginForm() {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      await apiSend("POST", "/auth/login", { email: form.get("email"), password: form.get("password") });
      // A full page load drops anything cached for a previous user.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    } catch (err) {
      setError(messageOf(err));
      setPending(false);
    }
  }

  return (
    // method="post" keeps the password out of the URL if JavaScript hasn't loaded yet.
    <form method="post" onSubmit={submit} className="space-y-5">
      <label className="block space-y-2 text-sm font-semibold text-[#314b3c]">
        <span>Email</span>
        <input name="email" type="email" autoComplete="username" placeholder="Enter your email" required autoFocus className={loginInput} />
      </label>
      <label className="block space-y-2 text-sm font-semibold text-[#314b3c]">
        <span>Password</span>
        <PasswordInput name="password" autoComplete="current-password" placeholder="Enter your password" required className={loginInput} />
      </label>
      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-3 text-sm text-red-800">
          <span aria-hidden>⚠</span>
          {error}
        </p>
      )}
      <button disabled={pending} className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#176245] px-4 text-base font-semibold text-white transition-colors hover:bg-[#105237] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176245] disabled:cursor-wait disabled:opacity-65">
        {pending && (
          <span
            aria-hidden
            className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
          />
        )}
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
