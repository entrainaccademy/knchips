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
let adminCookie: string;

before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.NODE_ENV = "test";
  process.env.MONGODB_URI = mongo.getUri("kn-chip-driverapp-test");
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
  for (const name of Object.keys(mongoose.connection.collections)) {
    await mongoose.connection.collections[name]?.deleteMany({});
  }
  const passwordHash = await hashPassword("password123");
  await User.create({ name: "Admin", email: "admin@example.com", role: "admin", passwordHash });
  const login = await call("/auth/login", { body: { email: "admin@example.com", password: "password123" } });
  adminCookie = login.headers.getSetCookie()[0]!.split(";")[0]!;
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

test("a driver signs in with phone+PIN and only sees their own orders and route", async () => {
  const driverRes = await call("/drivers", { cookie: adminCookie, body: { name: "Niyas K.", phone: "9999900001", pin: "1234", vehicle: "KL 10 AZ 4821" } });
  assert.equal(driverRes.status, 201);
  const { driver } = (await driverRes.json()) as { driver: { id: string; name: string } };

  const otherDriverRes = await call("/drivers", { cookie: adminCookie, body: { name: "Shameer P.", phone: "9999900002", pin: "4321" } });
  const { driver: otherDriver } = (await otherDriverRes.json()) as { driver: { name: string } };

  const badLogin = await call("/driver-auth/login", { body: { phone: "9999900001", pin: "0000" } });
  assert.equal(badLogin.status, 401);

  const login = await call("/driver-auth/login", { body: { phone: "9999900001", pin: "1234" } });
  assert.equal(login.status, 200);
  const driverCookie = login.headers.getSetCookie()[0]!.split(";")[0]!;

  const me = await call("/driver-auth/me", { cookie: driverCookie });
  assert.equal(me.status, 200);
  assert.equal((await me.json() as { driver: { name: string } }).driver.name, "Niyas K.");

  // A shop on the other driver's route: this driver must not be able to collect from it.
  const shopRes = await call("/shops", { cookie: adminCookie, body: { name: "Fresh Mart", driverName: otherDriver.name, openingBalance: 500 } });
  const { shop } = (await shopRes.json()) as { shop: { id: string } };
  const forbidden = await call("/driver-app/collections", { cookie: driverCookie, body: { shopId: shop.id, amount: 100, method: "Cash", date: "2027-01-01" } });
  assert.equal(forbidden.status, 403);

  // A shop on this driver's own route: collection succeeds and feeds their settlement.
  const ownShopRes = await call("/shops", { cookie: adminCookie, body: { name: "Makkah Supermarket", driverName: driver.name, openingBalance: 500 } });
  const { shop: ownShop } = (await ownShopRes.json()) as { shop: { id: string } };
  const collect = await call("/driver-app/collections", { cookie: driverCookie, body: { shopId: ownShop.id, amount: 300, method: "Cash", date: "2027-01-01" } });
  assert.equal(collect.status, 201);

  const settle = await call("/driver-app/settlements", { cookie: driverCookie, body: { date: "2027-01-01", cashHandedOver: 300, digitalReceipts: 0 } });
  assert.equal(settle.status, 201);
  const { settlement } = (await settle.json()) as { settlement: { cashCollected: number; cashVariance: number } };
  assert.equal(settlement.cashCollected, 300);
  assert.equal(settlement.cashVariance, 0);

  // No cross-driver reach into another driver's orders endpoint either.
  const orders = await call("/driver-app/orders", { cookie: driverCookie });
  assert.equal(orders.status, 200);
  assert.deepEqual((await orders.json() as { orders: unknown[] }).orders, []);
});
