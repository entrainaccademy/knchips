"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorClass } from "@/components/ui";
import { apiSend, messageOf } from "@/lib/client-api";
import type { User } from "@/lib/types";

export function ActiveToggle({ user }: { user: User }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function toggle() {
    setPending(true);
    setError("");
    try {
      await apiSend("PATCH", `/users/${user.id}`, { active: !user.active });
      router.refresh();
    } catch (err) {
      setError(messageOf(err));
    }
    setPending(false);
  }

  const action = user.active ? "Deactivate" : "Activate";
  return (
    <>
      {error && <span role="alert" className={`${errorClass} mr-2`}>{error}</span>}
      <button onClick={toggle} disabled={pending} aria-label={`${action} ${user.name}`} className="underline underline-offset-2 disabled:opacity-60">
        {action}
      </button>
    </>
  );
}
