"use client";

import { buttonClass } from "@/components/ui";

export default function AppError() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">This page couldn&apos;t load</h1>
      <p className="text-sm text-foreground/70">The server may be offline. Reload to try again.</p>
      <button onClick={() => window.location.reload()} className={buttonClass}>Reload</button>
    </div>
  );
}
