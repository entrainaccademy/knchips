import { Suspense, type ReactNode } from "react";
import { LogoutButton } from "@/components/logout-button";
import { NavLink } from "@/components/nav-link";
import { getCurrentUser } from "@/lib/server-api";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-foreground/15 px-6 py-3">
        <span className="font-semibold">kn-chip</span>
        <nav className="flex flex-1 gap-1">
          <Suspense>
            <NavLink href="/dashboard">Dashboard</NavLink>
            <AdminLinks />
          </Suspense>
        </nav>
        <Suspense>
          <UserName />
        </Suspense>
        <LogoutButton />
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 p-6">{children}</main>
    </div>
  );
}

async function AdminLinks() {
  const user = await getCurrentUser();
  return user.role === "admin" ? <NavLink href="/users">Users</NavLink> : null;
}

async function UserName() {
  const user = await getCurrentUser();
  return <span className="text-sm text-foreground/70">{user.name}</span>;
}
