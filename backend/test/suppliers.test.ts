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
let hashPassword: (password: string) => Promise<string>;
let createApp: () => import("express").Express;
let cookie: string;

before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.NODE_ENV = "test";
  process.env.MONGODB_URI = mongo.getUri("kn-chip-suppliers-test");
  process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-hs256";
  ({ User } = await import("../src/models/User.js"));
  ({ hashPassword } = await import("../src/utils/password.js"));
  ({ createApp } = await import("../src/app.js"));
  await mongoose.connect(process.env.MONGODB_URI);
  await User.init();
});

beforeEach(async () => {
  server?.close();
  server = createApp().listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  for (const name of mongoose.connection.collections ? Object.keys(mongoose.connection.collections) : []) {
    await mongoose.connection.collections[name]?.deleteMany({});
  }
  const passwordHash = await hashPassword("password123");
  await User.create({ name: "Admin", email: "admin@example.com", role: "admin", passwordHash });
  const login = await call("/auth/login", { body: { email: "admin@example.com", password: "password123" } });
  cookie = login.headers.getSetCookie()[0]!.split(";")[0]!;
});

after(async () => {
  server?.close();
  await mongoose.disconnect();
  await mongo?.stop();
});

function call(path: string, options: { method?: string; body?: unknown; cookie?: string } = {}) {
  return fetch(base + path, {
    method: options.method ?? (options.body === undefined ? "GET" : "POST"),
    headers: { "Content-Type": "application/json", Cookie: options.cookie ?? cookie ?? "" },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

test("create supplier, raw material, and a purchase updates stock and balance", async () => {
  const supplierRes = await call("/suppliers", { body: { name: "Malabar Agro Supplies", openingBalance: 1000 } });
  assert.equal(supplierRes.status, 201);
  const { supplier } = (await supplierRes.json()) as { supplier: { id: string; balance: number } };
  assert.equal(supplier.balance, 1000);

  const materialRes = await call("/raw-materials", { body: { name: "Raw banana", unit: "kg", openingStock: 100, cost: 30 } });
  assert.equal(materialRes.status, 201);
  const { material } = (await materialRes.json()) as { material: { id: string; stock: number } };
  assert.equal(material.stock, 100);

  const purchaseRes = await call("/purchases", {
    body: { supplierId: supplier.id, date: "2027-01-01", lines: [{ materialId: material.id, qty: 50, rate: 35 }] },
  });
  assert.equal(purchaseRes.status, 201);
  const { purchase } = (await purchaseRes.json()) as { purchase: { total: number } };
  assert.equal(purchase.total, 1750);

  const materialAfter = await (await call(`/raw-materials`)).json() as { materials: Array<{ id: string; stock: number; lastCost: number }> };
  const updated = materialAfter.materials.find((m) => m.id === material.id)!;
  assert.equal(updated.stock, 150);
  assert.equal(updated.lastCost, 35);

  const supplierAfter = await (await call(`/suppliers/${supplier.id}`)).json() as { supplier: { balance: number }; ledger: unknown[] };
  assert.equal(supplierAfter.supplier.balance, 1000 + 1750);
  assert.equal(supplierAfter.ledger.length, 1);
});

test("supplier payment reduces balance; overpayment is rejected", async () => {
  const { supplier } = (await (await call("/suppliers", { body: { name: "Kerala Oil Traders", openingBalance: 500 } })).json()) as { supplier: { id: string } };

  const over = await call("/supplier-payments", { body: { supplierId: supplier.id, amount: 600, method: "Cash", date: "2027-01-01" } });
  assert.equal(over.status, 400);

  const ok = await call("/supplier-payments", { body: { supplierId: supplier.id, amount: 200, method: "Cash", date: "2027-01-01" } });
  assert.equal(ok.status, 201);

  const after2 = (await (await call(`/suppliers/${supplier.id}`)).json()) as { supplier: { balance: number } };
  assert.equal(after2.supplier.balance, 300);
});

test("stock adjustment rejects negative results and records a ledger entry", async () => {
  const { material } = (await (await call("/raw-materials", { body: { name: "Sugar", unit: "kg", openingStock: 10 } })).json()) as { material: { id: string } };

  const tooMuch = await call(`/raw-materials/${material.id}/adjustments`, { body: { qty: -20, reason: "Spoilage" } });
  assert.equal(tooMuch.status, 400);

  const ok = await call(`/raw-materials/${material.id}/adjustments`, { body: { qty: -4, reason: "Spoilage" } });
  assert.equal(ok.status, 200);
  const { material: updated } = (await ok.json()) as { material: { stock: number } };
  assert.equal(updated.stock, 6);

  const ledger = (await (await call(`/raw-materials/${material.id}/ledger`)).json()) as { entries: Array<{ type: string; balanceAfter: number }> };
  assert.equal(ledger.entries[0]!.type, "adjustment");
  assert.equal(ledger.entries[0]!.balanceAfter, 6);
});
