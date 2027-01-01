/**
 * One-off migration: moves the old `suppliers`, `raw`, `purchases` and `supplierPayments`
 * sections out of the single ErpWorkspace blob and into their own collections, then strips
 * those keys from the stored blob. Safe to run against a workspace that no longer has them
 * (it's a no-op). Run by hand once: `tsx --env-file-if-exists=.env src/scripts/migrateSuppliersPurchases.ts`.
 */
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { ErpWorkspace } from "../erp/model.js";
import { Supplier } from "../erp/models/supplier.js";
import { RawMaterial } from "../erp/models/rawMaterial.js";
import { Purchase } from "../erp/models/purchase.js";
import { SupplierPayment, SUPPLIER_PAYMENT_METHODS } from "../erp/models/supplierPayment.js";

type Row = Record<string, string | number>;

await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });

const doc = await ErpWorkspace.findOne({ key: "main" });
if (!doc) {
  console.log("No ERP workspace found; nothing to migrate.");
  await mongoose.disconnect();
  process.exit(0);
}

const data = doc.data as Record<string, Row[]>;
const oldSuppliers = data.suppliers ?? [];
const oldRaw = data.raw ?? [];
const oldPurchases = data.purchases ?? [];
const oldPayments = data.supplierPayments ?? [];

if (!oldSuppliers.length && !oldRaw.length && !oldPurchases.length && !oldPayments.length) {
  console.log("Nothing to migrate: blob has no suppliers/raw/purchases/supplierPayments data.");
} else {
  const materialIdByName = new Map<string, mongoose.Types.ObjectId>();
  for (const r of oldRaw) {
    const material = await RawMaterial.create({
      name: String(r.name),
      unit: String(r.unit),
      reorderLevel: Number(r.reorder || 0),
      stock: Number(r.stock || 0),
      avgCost: Number(r.cost || 0),
      lastCost: Number(r.cost || 0),
    });
    materialIdByName.set(String(r.name), material._id);
  }

  const supplierIdByName = new Map<string, mongoose.Types.ObjectId>();
  for (const s of oldSuppliers) {
    const supplier = await Supplier.create({
      name: String(s.name),
      notes: s.location ? `Location: ${s.location}` : undefined,
      bankDetails: s.terms ? `Terms: ${s.terms}` : undefined,
      openingBalance: Number(s.balance || 0),
      openingBalanceDate: new Date().toISOString().slice(0, 10),
    });
    supplierIdByName.set(String(s.name), supplier._id);
  }

  for (const p of oldPurchases) {
    const supplierId = supplierIdByName.get(String(p.supplier));
    const materialId = materialIdByName.get(String(p.material));
    if (!supplierId || !materialId) continue;
    await Purchase.create({
      supplier: supplierId,
      supplierName: String(p.supplier),
      date: String(p.date),
      lines: [{ material: materialId, materialName: String(p.material), qty: Number(p.qty), unit: String(p.unit), rate: Number(p.rate), amount: Number(p.total) }],
      total: Number(p.total),
      createdBy: "migration",
    });
  }

  for (const sp of oldPayments) {
    const supplierId = supplierIdByName.get(String(sp.supplier));
    if (!supplierId) continue;
    await SupplierPayment.create({
      supplier: supplierId,
      supplierName: String(sp.supplier),
      amount: Number(sp.amount),
      method: SUPPLIER_PAYMENT_METHODS.find((m) => m === sp.method) ?? "Cash",
      date: String(sp.date),
      createdBy: "migration",
    });
  }

  console.log(`Migrated ${oldSuppliers.length} suppliers, ${oldRaw.length} raw materials, ${oldPurchases.length} purchases, ${oldPayments.length} payments.`);
}

const { suppliers, raw, purchases, supplierPayments, ...rest } = data;
await ErpWorkspace.updateOne({ key: "main" }, { $set: { data: rest }, $inc: { version: 1 } });
console.log("Removed suppliers/raw/purchases/supplierPayments from the ERP blob.");

await mongoose.disconnect();
process.exit(0);
