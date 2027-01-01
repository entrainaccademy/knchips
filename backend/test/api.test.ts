import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, test } from "node:test";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";

let mongo: MongoMemoryServer;
let server: Server;
let base: string;
let User: typeof import("../src/models/User.js").User;
let ErpWorkspace: typeof import("../src/erp/model.js").ErpWorkspace;
let hashPassword: (password: string) => Promise<string>;
let createApp: () => import("express").Express;

before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.NODE_ENV = "test";
  process.env.ERP_SEED_DEMO = "true";
  process.env.MONGODB_URI = mongo.getUri("kn-chip-test");
  process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-hs256";
  ({ User } = await import("../src/models/User.js"));
  ({ ErpWorkspace } = await import("../src/erp/model.js"));
  ({ hashPassword } = await import("../src/utils/password.js"));
  ({ createApp } = await import("../src/app.js"));
  await mongoose.connect(process.env.MONGODB_URI);
  await User.init();
});

beforeEach(async () => {
  server?.close();
  // A fresh app per test gives each one its own login rate limit.
  server = createApp().listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  await User.deleteMany({});
  await ErpWorkspace.deleteMany({});
  const passwordHash = await hashPassword("password123");
  await User.create([
    { name: "Admin", email: "admin@example.com", role: "admin", passwordHash },
    { name: "Staff", email: "staff@example.com", role: "staff", passwordHash },
  ]);
});

after(async () => {
  server?.close();
  await mongoose.disconnect();
  await mongo?.stop();
});

function call(path: string, options: { method?: string; body?: unknown; cookie?: string } = {}) {
  return fetch(base + path, {
    method: options.method ?? (options.body === undefined ? "GET" : "POST"),
    headers: { "Content-Type": "application/json", Cookie: options.cookie ?? "" },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

async function login(email: string, password = "password123") {
  const res = await call("/auth/login", { body: { email, password } });
  assert.equal(res.status, 200);
  return res.headers.getSetCookie()[0]!.split(";")[0]!;
}

test("login sets an httpOnly cookie that identifies the user", async () => {
  const res = await call("/auth/login", { body: { email: "ADMIN@example.com", password: "password123" } });
  assert.equal(res.status, 200);
  const setCookie = res.headers.getSetCookie()[0]!;
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Lax/);
  const me = await call("/auth/me", { cookie: setCookie.split(";")[0] });
  const { user } = (await me.json()) as { user: { email: string } };
  assert.equal(user.email, "admin@example.com");
  assert.equal("passwordHash" in user, false);
});

test("bad credentials, bad bodies and forged cookies are rejected", async () => {
  assert.equal((await call("/auth/login", { body: { email: "admin@example.com", password: "nope" } })).status, 401);
  assert.equal((await call("/auth/login", { body: { email: "ghost@example.com", password: "nope" } })).status, 401);
  assert.equal((await call("/auth/login", { body: { email: { $ne: null }, password: "x" } })).status, 400);
  assert.equal((await call("/auth/me")).status, 401);
  assert.equal((await call("/auth/me", { cookie: "kn_chip_session=forged" })).status, 401);
});

test("repeated failed logins are rate limited", async () => {
  const attempt = () => call("/auth/login", { body: { email: "admin@example.com", password: "" } });
  for (let i = 0; i < 10; i++) assert.equal((await attempt()).status, 400);
  assert.equal((await attempt()).status, 429);
});

test("only admins can manage users", async () => {
  assert.equal((await call("/users")).status, 401);
  const staff = await login("staff@example.com");
  assert.equal((await call("/users", { cookie: staff })).status, 403);
  assert.equal((await call("/dashboard", { cookie: staff })).status, 200);
});

test("admin creates a user, who can sign in; duplicates conflict", async () => {
  const cookie = await login("admin@example.com");
  const body = { name: "New", email: "new@example.com", password: "password123", role: "staff" };
  assert.equal((await call("/users", { cookie, body })).status, 201);
  assert.equal((await call("/users", { cookie, body })).status, 409);
  assert.equal((await call("/users", { cookie, body: { ...body, password: "short" } })).status, 400);
  await login("new@example.com");
});

test("deactivating a user ends their session; admins can't lock themselves out", async () => {
  const cookie = await login("admin@example.com");
  const staffCookie = await login("staff@example.com");
  const { users } = (await (await call("/users", { cookie })).json()) as { users: { id: string; email: string }[] };
  const idOf = (email: string) => users.find((u) => u.email === email)!.id;

  const off = await call(`/users/${idOf("staff@example.com")}`, { method: "PATCH", cookie, body: { active: false } });
  assert.equal(off.status, 200);
  assert.equal((await call("/auth/me", { cookie: staffCookie })).status, 401);

  const self = await call(`/users/${idOf("admin@example.com")}`, { method: "PATCH", cookie, body: { role: "staff" } });
  assert.equal(self.status, 400);
  assert.equal((await call("/users/not-an-id", { method: "PATCH", cookie, body: {} })).status, 404);
});

test("ERP records persist across sessions and reject stale saves", async () => {
  const admin = await login("admin@example.com");
  const staff = await login("staff@example.com");
  assert.equal((await call("/erp")).status, 401);
  const initial = (await (await call("/erp", { cookie: admin })).json()) as { version: number; data: Record<string, Array<Record<string, string | number>>> };
  assert.equal(initial.data.shops!.length, 6);
  initial.data.shops![0]!.balance = 1234;
  const saved = await call("/erp", { method: "PUT", cookie: admin, body: initial });
  assert.equal(saved.status, 200);
  const next = (await saved.json()) as typeof initial;
  assert.equal(next.version, initial.version + 1);
  const otherSession = (await (await call("/erp", { cookie: staff })).json()) as typeof initial;
  assert.equal(otherSession.data.shops![0]!.balance, 1234);
  assert.equal((await call("/erp", { method: "PUT", cookie: staff, body: initial })).status, 409);
  assert.equal((await call("/erp", { method: "PUT", cookie: admin, body: { version: next.version, data: {} } })).status, 400);
  assert.equal((await call("/erp/reset", { method: "POST", cookie: staff })).status, 403);
  assert.equal((await call("/erp/reset", { method: "POST", cookie: admin })).status, 200);
  const reset = (await (await call("/erp", { cookie: staff })).json()) as typeof initial;
  assert.equal(reset.data.shops![0]!.balance, 2110);
});
