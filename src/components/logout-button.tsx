"use client";

import { useState } from "react";
import { apiSend } from "@/lib/client-api";

export function LogoutButton() {
  const [failed, setFailed] = useState(false);

  async function logout() {
    try {
      await apiSend("POST", "/auth/logout");
      // A full page load drops the signed-in pages cached in the browser.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/login");
    } catch {
      setFailed(true);
    }
  }

  return (
    <button onClick={logout} className="rounded-md px-3 py-1.5 text-sm hover:bg-foreground/10">
      {failed ? "Sign out failed, retry" : "Sign out"}
    </button>
  );
}
