"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { buttonClass, errorClass, inputClass } from "@/components/ui";
import { PasswordInput } from "@/components/password-input";
import { apiSend, messageOf } from "@/lib/client-api";

export function AddUserForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setError("");
    try {
      await apiSend("POST", "/users", Object.fromEntries(new FormData(form)));
      form.reset();
      router.refresh();
    } catch (err) {
      setError(messageOf(err));
    }
    setPending(false);
  }

  return (
    <form method="post" onSubmit={submit} className="space-y-4">
      <h2 className="font-medium">Add a user</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span>Name</span>
          <input name="name" required maxLength={100} className={inputClass} />
        </label>
        <label className="space-y-1 text-sm">
          <span>Email</span>
          <input name="email" type="email" required autoComplete="off" className={inputClass} />
        </label>
        <label className="space-y-1 text-sm">
          <span>Password (at least 8 characters)</span>
          <PasswordInput name="password" required minLength={8} autoComplete="new-password" />
        </label>
        <label className="space-y-1 text-sm">
          <span>Role</span>
          <select name="role" defaultValue="staff" className={inputClass}>
            <option value="staff">Staff</option>
            <option value="admin">Admin</option>
          </select>
        </label>
      </div>
      {error && <p role="alert" className={errorClass}>{error}</p>}
      <button disabled={pending} className={buttonClass}>{pending ? "Adding…" : "Add user"}</button>
    </form>
  );
}
