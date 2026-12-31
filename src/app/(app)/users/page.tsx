import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { apiGet, getCurrentUser } from "@/lib/server-api";
import type { User } from "@/lib/types";
import { ActiveToggle } from "./active-toggle";
import { AddUserForm } from "./add-user-form";

export const metadata: Metadata = { title: "Users" };

export default function UsersPage() {
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">Users</h1>
      <Suspense fallback={<p className="text-sm text-foreground/70">Loading…</p>}>
        <Users />
      </Suspense>
    </>
  );
}

async function Users() {
  const me = await getCurrentUser();
  if (me.role !== "admin") redirect("/dashboard");
  const { users } = await apiGet<{ users: User[] }>("/users");

  return (
    <div className="space-y-8">
      <AddUserForm />
      <div className="overflow-x-auto rounded-lg border border-foreground/15">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-foreground/15 text-foreground/70">
            <tr>
              {["Name", "Email", "Role", "Status", ""].map((heading) => (
                <th key={heading} className="px-4 py-2 font-medium">{heading || <span className="sr-only">Actions</span>}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-foreground/10 last:border-0">
                <td className="px-4 py-2">{user.name}</td>
                <td className="px-4 py-2">{user.email}</td>
                <td className="px-4 py-2 capitalize">{user.role}</td>
                <td className="px-4 py-2">{user.active ? "Active" : "Inactive"}</td>
                <td className="px-4 py-2 text-right">{user.id !== me.id && <ActiveToggle user={user} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
