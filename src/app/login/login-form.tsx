"use client";

import { useState, type FormEvent } from "react";
import { buttonClass, errorClass, inputClass } from "@/components/ui";
import { PasswordInput } from "@/components/password-input";
import { apiSend, messageOf } from "@/lib/client-api";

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
    <form method="post" onSubmit={submit} className="space-y-4">
      <label className="block space-y-1 text-sm font-medium">
        <span>Email</span>
        <input name="email" type="email" autoComplete="username" required autoFocus className={inputClass} />
      </label>
      <label className="block space-y-1 text-sm font-medium">
        <span>Password</span>
        <PasswordInput name="password" autoComplete="current-password" required />
      </label>
      {error && (
        <p role="alert" className={`${errorClass} flex items-center gap-2 rounded-md bg-red-50 px-3 py-2 dark:bg-red-950/40`}>
          <span aria-hidden>⚠</span>
          {error}
        </p>
      )}
      <button disabled={pending} className={`${buttonClass} flex w-full items-center justify-center gap-2`}>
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
