"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { apiSend } from "@/lib/client-api";
import {
  adjustProductStock, adjustRawMaterialStock, approveDriverSettlement, cancelOrder, completeBatch as completeBatchApi,
  createBatch as createBatchApi, createCollection, createDriver, createDriverSettlement, createOrder as createOrderApi,
  createProduct, createPurchase, createRawMaterial, createReturn, createShop, createSupplier, createSupplierPayment,
  deliverOrder, getBatch, getBom, getProductLedger, getRawMaterialLedger, getShop, getSupplier, issueBatch,
  listAuditLog, listBatches, listCollections, listDriverSettlements, listDrivers, listInvoices, listOrders,
  listProducts, listPurchases, listRawMaterials, listReturns, listShops, listSuppliers, listVanStock,
  loadOrdersForDriver, prepareOrder, recordProductOutput, rejectDriverSettlement, resetDriverPin, returnVanStock,
  saveBom, setShopStatus, setSupplierStatus, updateDriver, updateProduct, updateRawMaterial, updateShop, updateSupplier,
  type Batch as BatchT, type DriverSettlement as DriverSettlementT, type Driver as DriverT, type Order as OrderT,
  type Product as ProductT, type Purchase as PurchaseT, type RawMaterial as RawMaterialT, type Return as ReturnT,
  type Shop as ShopT, type Supplier as SupplierT, type VanStockEntry,
} from "@/lib/erp-api";
import { DB, Row, groups, money, seed, sum, today } from "./erp-data";
import ReportsView from "./reports-view";
import "./erp.css";

type Field = { key: string; label: string; type?: string; options?: string[]; required?: boolean };
type Dialog = { title: string; fields?: Field[]; values?: Row; save?: (values: Row) => void | Promise<void>; detail?: Row };
const copy = (db: DB): DB => structuredClone(db);
const val = (row: Row, key: string) => String(row[key] ?? "");
const numeric = (row: Row, key: string) => Number(row[key] || 0);
const id = (prefix: string, rows: Row[], start: number) => `${prefix}${["r", "P", "S", "D", "U"].includes(prefix) ? "" : "-"}${start + rows.length}`;
const field = (key: string, label: string, type = "text", options?: string[], required = true): Field => ({ key, label, type, options, required });

export default function ERP() {
  const router = useRouter();
  const [db, setDb] = useState<DB>(seed);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [demoResetAllowed, setDemoResetAllowed] = useState(false);
  const revision = useRef(0);
  const saving = useRef(false);
  const requestNumber = useRef(0);
  const [page, setPage] = useState("Dashboard");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [stockTab, setStockTab] = useState("Raw materials");
  const [notice, setNotice] = useState("");
  const [displayDate, setDisplayDate] = useState("Today");
  const [accountRole, setAccountRole] = useState<"admin" | "staff" | null>(null);
  const [staffRole, setStaffRole] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<Row[]>([]);
  const [accountsError, setAccountsError] = useState("");
  const [suppliers, setSuppliers] = useState<SupplierT[]>([]);
  const [rawMaterials, setRawMaterials] = useState<RawMaterialT[]>([]);
  const [purchases, setPurchases] = useState<PurchaseT[]>([]);
  const [batches, setBatches] = useState<BatchT[]>([]);
  const [products, setProducts] = useState<ProductT[]>([]);
  const [shops, setShops] = useState<ShopT[]>([]);
  const [orders, setOrders] = useState<OrderT[]>([]);
  const [vanStock, setVanStock] = useState<VanStockEntry[]>([]);
  const [invoices, setInvoices] = useState<Awaited<ReturnType<typeof listInvoices>>>([]);
  const [collectionRecords, setCollectionRecords] = useState<Awaited<ReturnType<typeof listCollections>>>([]);
  const [returnRecords, setReturnRecords] = useState<ReturnT[]>([]);
  const [settlements, setSettlements] = useState<DriverSettlementT[]>([]);
  const [drivers, setDrivers] = useState<DriverT[]>([]);
  const [auditLog, setAuditLog] = useState<Row[]>([]);
  const [auditError, setAuditError] = useState("");
  const loadSuppliers = useCallback(async () => { try { setSuppliers(await listSuppliers()); } catch (err) { setNotice(err instanceof Error ? err.message : "Could not load suppliers"); } }, []);
  const loadRawMaterials = useCallback(async () => { try { setRawMaterials(await listRawMaterials()); } catch (err) { setNotice(err instanceof Error ? err.message : "Could not load raw materials"); } }, []);
  const loadPurchases = useCallback(async () => { try { setPurchases(await listPurchases()); } catch (err) { setNotice(err instanceof Error ? err.message : "Could not load purchases"); } }, []);
  const loadBatches = useCallback(async () => { try { setBatches(await listBatches()); } catch (err) { setNotice(err instanceof Error ? err.message : "Could not load production batches"); } }, []);
  const loadProducts = useCallback(async () => { try { setProducts(await listProducts()); } catch (err) { setNotice(err instanceof Error ? err.message : "Could not load products"); } }, []);
  const loadShops = useCallback(async () => { try { setShops(await listShops()); } catch (err) { setNotice(err instanceof Error ? err.message : "Could not load shops"); } }, []);
  const loadOrdersList = useCallback(async () => { try { setOrders(await listOrders()); } catch (err) { setNotice(err instanceof Error ? err.message : "Could not load shop orders"); } }, []);
  const loadVanStock = useCallback(async () => { try { setVanStock(await listVanStock()); } catch (err) { setNotice(err instanceof Error ? err.message : "Could not load van stock"); } }, []);
  const loadInvoices = useCallback(async () => { try { setInvoices(await listInvoices()); } catch (err) { setNotice(err instanceof Error ? err.message : "Could not load invoices"); } }, []);
  const loadCollections = useCallback(async () => { try { setCollectionRecords(await listCollections()); } catch (err) { setNotice(err instanceof Error ? err.message : "Could not load collections"); } }, []);
  const loadReturns = useCallback(async () => { try { setReturnRecords(await listReturns()); } catch (err) { setNotice(err instanceof Error ? err.message : "Could not load returns"); } }, []);
  const loadSettlements = useCallback(async () => { try { setSettlements(await listDriverSettlements()); } catch (err) { setNotice(err instanceof Error ? err.message : "Could not load settlements"); } }, []);
  const loadDrivers = useCallback(async () => { try { setDrivers(await listDrivers()); } catch (err) { setNotice(err instanceof Error ? err.message : "Could not load drivers"); } }, []);
  useEffect(() => {
    if (page === "Suppliers") void loadSuppliers();
    if (page === "Purchases") { void loadPurchases(); void loadSuppliers(); void loadRawMaterials(); }
    if (page === "Godown inventory") { void loadRawMaterials(); void loadProducts(); }
    if (page === "Manufacturing" || page === "Product catalog") { void loadRawMaterials(); void loadProducts(); }
    if (page === "Manufacturing") void loadBatches();
    if (page === "Shops & customers") { void loadShops(); void loadInvoices(); void loadCollections(); void loadDrivers(); }
    if (page === "Shop orders") { void loadOrdersList(); void loadShops(); void loadProducts(); }
    if (page === "Van loading") { void loadOrdersList(); void loadVanStock(); void loadProducts(); void loadDrivers(); }
    if (page === "Deliveries") { void loadOrdersList(); void loadInvoices(); void loadProducts(); }
    if (page === "Drivers & vans") { void loadDrivers(); void loadShops(); void loadVanStock(); }
    if (page === "Product returns") { void loadReturns(); void loadShops(); void loadProducts(); }
    if (page === "Invoices") void loadInvoices();
    if (page === "Collections") { void loadCollections(); void loadShops(); }
    if (page === "Driver settlement") { void loadCollections(); void loadSettlements(); void loadDrivers(); }
    if (page === "Reports") { void loadInvoices(); void loadSuppliers(); void loadShops(); void loadRawMaterials(); void loadProducts(); void loadBatches(); }
    if (page === "Dashboard") { void loadSuppliers(); void loadRawMaterials(); void loadBatches(); void loadProducts(); void loadShops(); void loadOrdersList(); void loadInvoices(); void loadCollections(); void loadSettlements(); }
  }, [page, loadSuppliers, loadRawMaterials, loadPurchases, loadBatches, loadProducts, loadShops, loadOrdersList, loadVanStock, loadInvoices, loadCollections, loadReturns, loadSettlements, loadDrivers]);
  const loadAccounts = useCallback(async () => {
    const res = await fetch("/api/users", { cache: "no-store" });
    if (!res.ok) throw new Error("Could not load sign-in accounts");
    const result = await res.json() as { users: Array<{ id: string; name: string; email: string; role: string; staffRole?: string; active: boolean }> };
    setAccounts(result.users.map(user => ({ id: user.id, name: user.name, email: user.email, role: user.role, staffRole: user.staffRole || "Super Admin", status: user.active ? "Active" : "Inactive" })));
    setAccountsError("");
  }, []);
  useEffect(() => {
    setDisplayDate(new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }));
    void fetch("/api/auth/me", { cache: "no-store" }).then(async res => {
      if (!res.ok) return;
      const result = await res.json() as { user: { role: "admin" | "staff"; staffRole?: string } };
      setAccountRole(result.user.role);
      setStaffRole(result.user.staffRole || "Super Admin");
    }).catch(() => {});
  }, []);
  useEffect(() => {
    if (page === "Users & permissions" && accountRole === "admin") {
      void loadAccounts().catch(err => setAccountsError(err instanceof Error ? err.message : "Could not load accounts"));
    }
    if (page === "Audit log" && accountRole === "admin") {
      void listAuditLog().then(entries => { setAuditLog(entries as unknown as Row[]); setAuditError(""); }).catch(err => setAuditError(err instanceof Error ? err.message : "Could not load audit log"));
    }
  }, [page, accountRole, loadAccounts]);
  const load = useCallback(async () => {
    if (saving.current) return;
    const request = ++requestNumber.current;
    try {
      const res = await fetch("/api/erp", { cache: "no-store", signal: AbortSignal.timeout(10000) });
      if (res.status === 401) { router.replace("/login"); return; }
      if (!res.ok) throw new Error("ERP database is unavailable. Check the API and database connection, then retry.");
      const result = await res.json() as { version: number; data: DB; demoResetAllowed?: boolean };
      if (request !== requestNumber.current) return;
      revision.current = result.version;
      setDb(result.data);
      setDemoResetAllowed(Boolean(result.demoResetAllowed));
      setLoadError("");
    } catch (err) {
      if (request === requestNumber.current) setLoadError(err instanceof Error ? err.message : "Could not load ERP data");
    } finally { setReady(true); }
  }, [router]);
  useEffect(() => {
    void load();
    const refresh = () => { if (document.visibilityState === "visible") void load(); };
    const timer = window.setInterval(refresh, 15000);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [load]);
  const change = async (fn: (next: DB) => void, message = "Saved successfully") => {
    if (saving.current || !ready || loadError) return;
    saving.current = true;
    requestNumber.current++;
    try {
      const next = copy(db);
      fn(next);
      const res = await fetch("/api/erp", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: revision.current, data: next }),
        signal: AbortSignal.timeout(10000),
      });
      if (res.status === 401) { router.replace("/login"); return; }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        if (res.status === 409) { saving.current = false; await load(); }
        throw new Error(body.error || "Could not save ERP data");
      }
      const result = await res.json() as { version: number; data: DB };
      revision.current = result.version;
      setDb(result.data);
      setDialog(null);
      setNotice(message);
      setTimeout(() => setNotice(""), 3500);
    } catch (err) { setNotice(err instanceof Error ? err.message : "Could not save ERP data"); }
    finally { saving.current = false; }
  };
  const resetData = async () => {
    try {
      const res = await fetch("/api/erp/reset", { method: "POST", signal: AbortSignal.timeout(10000) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Could not reset ERP data");
      const result = await res.json() as { version: number; data: DB };
      revision.current = result.version;
      setDb(result.data); setDialog(null); setNotice("ERP data reset for all users");
    } catch (err) { setNotice(err instanceof Error ? err.message : "Could not reset ERP data"); }
  };
  const signOut = async () => {
    try {
      await apiSend("POST", "/auth/logout");
      router.replace("/login");
      router.refresh();
    } catch (err) { setNotice(err instanceof Error ? err.message : "Could not sign out"); }
  };
  const go = (name: string) => { setPage(name); setSearch(""); setFilter("All"); setDialog(null); };
  const ask = (title: string, fields: Field[], save: (v: Row) => void, values: Row = {}) => setDialog({ title, fields, save, values });
  const staffRoleOptions = ["Super Admin","Admin","Production Staff","Warehouse Staff","Accountant"];
  const addAccount = () => ask("Add sign-in user", [field("name","Name"),field("email","Email","email"),field("password","Password","password"),field("role","Sign-in level","select",["admin","staff"]),field("staffRole","Staff role","select",staffRoleOptions)], async v => {
    await apiSend("POST", "/users", v);
    await loadAccounts();
    setDialog(null); setNotice("Sign-in user added");
  });
  const editAccount = (row: Row) => ask(`Edit ${row.name}`, [field("name","Name"),field("role","Sign-in level","select",["admin","staff"]),field("staffRole","Staff role","select",staffRoleOptions),field("status","Status","select",["Active","Inactive"])], async v => {
    await apiSend("PATCH", `/users/${row.id}`, { name: v.name, role: v.role, staffRole: v.staffRole, active: v.status === "Active" });
    await loadAccounts();
    setDialog(null); setNotice("Sign-in user updated");
  }, row);
  const detail = (row: Row, title = val(row, "id")) => setDialog({ title, detail: row });
  const materialLabel = (m: RawMaterialT) => `${m.id} · ${m.name} (${m.unit})`;
  const supplierLabel = (s: SupplierT) => `${s.id} · ${s.name}`;
  const parseOptionId = (v: string) => v.split(" ·")[0];
  const purchase = () => ask("New raw material purchase", [
    field("supplier","Supplier","select",suppliers.map(supplierLabel)),
    field("invoiceNumber","Supplier invoice number","text",undefined,false),
    field("date","Purchase date","date"),
    field("material1","Material","select",rawMaterials.map(materialLabel)),
    field("qty1","Quantity","number"),
    field("rate1","Rate per unit (₹)","number"),
    field("material2","Material (line 2)","select",rawMaterials.map(materialLabel),false),
    field("qty2","Quantity (line 2)","number",undefined,false),
    field("rate2","Rate per unit (₹) (line 2)","number",undefined,false),
    field("material3","Material (line 3)","select",rawMaterials.map(materialLabel),false),
    field("qty3","Quantity (line 3)","number",undefined,false),
    field("rate3","Rate per unit (₹) (line 3)","number",undefined,false),
  ], async v => {
    const lines = [1,2,3].map(n => ({ materialId: val(v,`material${n}`) ? parseOptionId(val(v,`material${n}`)) : "", qty: numeric(v,`qty${n}`), rate: numeric(v,`rate${n}`) })).filter(l => l.materialId);
    if (!lines.length) throw new Error("Add at least one material line");
    if (lines.some(l => l.qty <= 0 || l.rate < 0)) throw new Error("Enter a valid quantity and rate for each line");
    await createPurchase({ supplierId: parseOptionId(val(v,"supplier")), invoiceNumber: val(v,"invoiceNumber") || undefined, date: val(v,"date"), lines });
    await Promise.all([loadPurchases(), loadRawMaterials(), loadSuppliers()]);
    setDialog(null); setNotice("Purchase saved; raw stock and supplier balance updated");
  }, {date:today()});
  const paySupplier = (supplier: SupplierT) => ask(`Pay ${supplier.name}`, [field("amount","Payment amount (₹)","number"),field("method","Method","select",["Cash","UPI","Bank transfer"]),field("date","Date","date")], async v => {
    const amount = numeric(v,"amount");
    if (amount <= 0) throw new Error("Amount must be positive");
    await createSupplierPayment({ supplierId: supplier.id, amount, method: String(v.method), date: val(v,"date") });
    await loadSuppliers();
    setDialog(null); setNotice("Supplier payment recorded");
  }, {date:today()});
  const addSupplier = () => ask("Add supplier", [field("name","Supplier name"),field("contactName","Contact person","text",undefined,false),field("phone","Phone","tel",undefined,false),field("gstin","GSTIN","text",undefined,false),field("location","Location / address","text",undefined,false),field("creditLimit","Credit limit (₹)","number",undefined,false),field("openingBalance","Opening balance (₹)","number",undefined,false)], async v => {
    await createSupplier({ name: String(v.name), contactName: val(v,"contactName")||undefined, phone: val(v,"phone")||undefined, gstin: val(v,"gstin")||undefined, location: val(v,"location")||undefined, creditLimit: v.creditLimit ? numeric(v,"creditLimit") : undefined, openingBalance: v.openingBalance ? numeric(v,"openingBalance") : undefined });
    await loadSuppliers();
    setDialog(null); setNotice("Supplier added");
  });
  const editSupplier = (s: SupplierT) => ask(`Edit ${s.name}`, [field("name","Supplier name"),field("contactName","Contact person","text",undefined,false),field("phone","Phone","tel",undefined,false),field("gstin","GSTIN","text",undefined,false),field("location","Location / address","text",undefined,false),field("creditLimit","Credit limit (₹)","number",undefined,false)], async v => {
    await updateSupplier(s.id, { name: String(v.name), contactName: val(v,"contactName")||undefined, phone: val(v,"phone")||undefined, gstin: val(v,"gstin")||undefined, location: val(v,"location")||undefined, creditLimit: v.creditLimit ? numeric(v,"creditLimit") : undefined });
    await loadSuppliers();
    setDialog(null); setNotice("Supplier updated");
  }, { name: s.name, contactName: s.contactName||"", phone: s.phone||"", gstin: s.gstin||"", location: s.location||"", creditLimit: s.creditLimit||"" });
  const toggleSupplierStatus = (s: SupplierT) => setSupplierStatus(s.id, s.status === "active" ? "blocked" : "active").then(async () => { await loadSuppliers(); setNotice(s.status === "active" ? "Supplier blocked" : "Supplier activated"); }).catch(err => setNotice(err instanceof Error ? err.message : "Could not update supplier"));
  const supplierLedger = async (s: SupplierT) => {
    const { supplier, ledger } = await getSupplier(s.id);
    setDialog({ title: `${supplier.name} ledger`, detail: { Balance: money(supplier.balance), Status: supplier.status, Transactions: ledger.map(e => `${e.date}: ${e.kind === "purchase" ? "Purchase" : "Payment"} ${money(e.amount)}${e.ref ? ` (${e.ref})` : ""}`).join(" | ") || "No transactions yet" } });
  };
  const shopLabel = (s: ShopT) => `${s.id} · ${s.name}`;
  const productLabel = (p: ProductT) => `${p.id} · ${p.name} ${p.size}`;
  const addShop = () => ask("Add shop", [field("name","Shop name"),field("contactName","Contact person","text",undefined,false),field("phone","Phone","tel",undefined,false),field("location","Location","text",undefined,false),field("driverName","Driver","select",drivers.map(d=>d.name),false),field("creditLimit","Credit limit (₹)","number",undefined,false),field("creditDays","Credit days","number",undefined,false),field("openingBalance","Opening balance (₹)","number",undefined,false)], async v => {
    await createShop({ name: String(v.name), contactName: val(v,"contactName")||undefined, phone: val(v,"phone")||undefined, location: val(v,"location")||undefined, driverName: val(v,"driverName")||undefined, creditLimit: v.creditLimit ? numeric(v,"creditLimit") : undefined, creditDays: v.creditDays ? numeric(v,"creditDays") : undefined, openingBalance: v.openingBalance ? numeric(v,"openingBalance") : undefined });
    await loadShops();
    setDialog(null); setNotice("Shop added");
  });
  const editShop = (s: ShopT) => ask(`Edit ${s.name}`, [field("name","Shop name"),field("contactName","Contact person","text",undefined,false),field("phone","Phone","tel",undefined,false),field("location","Location","text",undefined,false),field("driverName","Driver","select",drivers.map(d=>d.name),false),field("creditLimit","Credit limit (₹)","number",undefined,false)], async v => {
    await updateShop(s.id, { name: String(v.name), contactName: val(v,"contactName")||undefined, phone: val(v,"phone")||undefined, location: val(v,"location")||undefined, driverName: val(v,"driverName")||undefined, creditLimit: v.creditLimit ? numeric(v,"creditLimit") : undefined });
    await loadShops();
    setDialog(null); setNotice("Shop updated");
  }, { name: s.name, contactName: s.contactName||"", phone: s.phone||"", location: s.location||"", driverName: s.driverName||"", creditLimit: s.creditLimit||"" });
  const toggleShopStatus = (s: ShopT) => setShopStatus(s.id, s.status === "active" ? "blocked" : "active").then(async () => { await loadShops(); setNotice(s.status === "active" ? "Shop blocked" : "Shop activated"); }).catch(err => setNotice(err instanceof Error ? err.message : "Could not update shop"));
  const shopLedger = async (s: ShopT) => {
    const { shop, ledger } = await getShop(s.id);
    setDialog({ title: `${shop.name} ledger`, detail: { Balance: money(shop.balance), Status: shop.status, Transactions: ledger.map(e => `${e.date}: ${e.kind} ${money(e.amount)}`).join(" | ") || "No transactions yet" } });
  };
  const addDriver = () => ask("Add driver", [field("name","Driver name"),field("phone","Phone"),field("pin","Login PIN (4-8 digits)"),field("vehicle","Vehicle","text",undefined,false),field("route","Assigned route","text",undefined,false),field("licenseNumber","License number","text",undefined,false)], async v => {
    await createDriver({ name: String(v.name), phone: String(v.phone), pin: String(v.pin), vehicle: val(v,"vehicle")||undefined, route: val(v,"route")||undefined, licenseNumber: val(v,"licenseNumber")||undefined });
    await loadDrivers();
    setDialog(null); setNotice("Driver added");
  });
  const editDriver = (d: DriverT) => ask(`Edit ${d.name}`, [field("name","Driver name"),field("vehicle","Vehicle","text",undefined,false),field("route","Assigned route","text",undefined,false),field("licenseNumber","License number","text",undefined,false)], async v => {
    await updateDriver(d.id, { name: String(v.name), vehicle: val(v,"vehicle")||undefined, route: val(v,"route")||undefined, licenseNumber: val(v,"licenseNumber")||undefined });
    await loadDrivers();
    setDialog(null); setNotice("Driver updated");
  }, { name: d.name, vehicle: d.vehicle||"", route: d.route||"", licenseNumber: d.licenseNumber||"" });
  const resetPin = (d: DriverT) => ask(`Reset PIN · ${d.name}`, [field("pin","New login PIN (4-8 digits)")], async v => {
    await resetDriverPin(d.id, String(v.pin));
    setDialog(null); setNotice("PIN reset");
  });
  const toggleDriverStatus = (d: DriverT) => updateDriver(d.id, { status: d.status === "active" ? "inactive" : "active" }).then(async () => { await loadDrivers(); setNotice(d.status === "active" ? "Driver deactivated" : "Driver activated"); }).catch(err => setNotice(err instanceof Error ? err.message : "Could not update driver"));
  const collect = (shop?: ShopT) => ask("Record payment", [field("shop","Shop","select",shops.map(shopLabel)),field("amount","Amount (₹)","number"),field("method","Method","select",["Cash","UPI","Bank transfer"]),field("date","Date","date")], async v => {
    const shopId = parseOptionId(val(v,"shop"));
    const amount = numeric(v,"amount");
    if (amount <= 0) throw new Error("Amount must be positive");
    await createCollection({ shopId, amount, method: String(v.method), date: val(v,"date") });
    await Promise.all([loadShops(), loadCollections()]);
    setDialog(null); setNotice("Collection recorded; customer balance updated");
  }, {shop: shop ? shopLabel(shop) : "", date:today()});
  const createOrder = () => ask("New shop order", [field("shop","Shop","select",shops.map(shopLabel)),field("product1","Product","select",products.map(productLabel)),field("qty1","Packs","number"),field("product2","Product (line 2)","select",products.map(productLabel),false),field("qty2","Packs (line 2)","number",undefined,false),field("product3","Product (line 3)","select",products.map(productLabel),false),field("qty3","Packs (line 3)","number",undefined,false),field("date","Delivery date","date")], async v => {
    const lines = [1,2,3].map(n => ({ productId: val(v,`product${n}`) ? parseOptionId(val(v,`product${n}`)) : "", qty: numeric(v,`qty${n}`) })).filter(l => l.productId && l.qty > 0);
    if (!lines.length) throw new Error("Add at least one product line");
    await createOrderApi({ shopId: parseOptionId(val(v,"shop")), date: val(v,"date"), lines });
    await loadOrdersList();
    setDialog(null); setNotice("Order booked");
  }, {date:today()});
  const prepare = (order: OrderT) => prepareOrder(order.id).then(async () => { await loadOrdersList(); setNotice("Picking list prepared"); }).catch(err => setNotice(err instanceof Error ? err.message : "Could not prepare order"));
  const cancel = (order: OrderT) => cancelOrder(order.id).then(async () => { await loadOrdersList(); setNotice("Order cancelled"); }).catch(err => setNotice(err instanceof Error ? err.message : "Could not cancel order"));
  const assignVanLoad = (driverName?: string) => {
    const available = orders.filter(o => o.status === "prepared" && (!driverName || o.driverName === driverName));
    if (!available.length) { setNotice("Prepare an order before loading"); return; }
    ask("New van load", [field("driver","Driver","select",drivers.map(d=>d.name))], async v => {
      await loadOrdersForDriver(String(v.driver));
      await Promise.all([loadOrdersList(), loadVanStock(), loadProducts()]);
      setDialog(null); setNotice("Orders loaded; godown and van stock updated");
    }, {driver: driverName || ""});
  };
  const deliver = (order: OrderT) => ask(`Confirm delivery · ${order.id}`, order.lines.flatMap((l,i) => [field(`actual${i}`, `Actual packs delivered · ${l.productName}`, "number")]).concat(field("date","Delivery date","date")), async v => {
    const lines = order.lines.map((l,i) => ({ productId: l.product, actualQty: numeric(v,`actual${i}`) }));
    const { invoice } = await deliverOrder(order.id, { lines, date: val(v,"date") });
    await Promise.all([loadOrdersList(), loadVanStock(), loadInvoices(), loadShops()]);
    setDialog(null); setNotice(`Delivery confirmed; invoice ${invoice.id} created`);
  }, Object.fromEntries([...order.lines.map((l,i) => [`actual${i}`, l.qty]), ["date", today()]]));
  const returnVan = (v: VanStockEntry) => ask(`Return to godown · ${v.productName}`, [field("qty","Quantity to return","number"),field("date","Date","date")], async val2 => {
    const qty = numeric(val2,"qty");
    if (qty <= 0 || qty > v.qty) throw new Error("Enter a quantity up to the current van stock");
    await returnVanStock({ driverName: v.driverName, productId: v.product, qty, date: val(val2,"date") });
    await Promise.all([loadVanStock(), loadProducts()]);
    setDialog(null); setNotice("Stock returned to godown");
  }, {date:today()});
  const createBatch = () => ask("Create production batch", [field("product","Product","select",products.map(productLabel)),field("plannedQty","Planned packs","number"),field("date","Date","date")], async v => {
    const p = products.find(x => x.id === parseOptionId(val(v,"product")));
    if (!p) throw new Error("Select a product");
    const plannedQty = numeric(v,"plannedQty");
    if (plannedQty <= 0) throw new Error("Planned packs must be positive");
    await createBatchApi({ productId: p.id, productName: `${p.name} ${p.size}`, plannedQty, date: val(v,"date") });
    await loadBatches();
    setDialog(null); setNotice("Production batch planned");
  }, {date:today()});
  const issue = async (batch: BatchT) => {
    const { suggestedLines } = await getBatch(batch.id);
    const lineFields = [1,2,3].flatMap(n => [
      field(`material${n}`, n===1?"Material":`Material (line ${n})`, "select", rawMaterials.map(materialLabel), n===1),
      field(`qty${n}`, n===1?"Quantity to issue":`Quantity to issue (line ${n})`, "number", undefined, n===1),
    ]);
    const initial: Row = {};
    suggestedLines.slice(0,3).forEach((s,i) => { initial[`material${i+1}`] = `${s.materialId} · ${s.materialName} (${s.unit})`; initial[`qty${i+1}`] = Math.round(s.qty*100)/100; });
    ask(`Issue materials · ${batch.productName}`, lineFields, async v => {
      const lines = [1,2,3].map(n => ({ materialId: val(v,`material${n}`) ? parseOptionId(val(v,`material${n}`)) : "", qty: numeric(v,`qty${n}`) })).filter(l => l.materialId && l.qty > 0);
      if (!lines.length) throw new Error("Add at least one material line");
      await issueBatch(batch.id, { lines });
      await Promise.all([loadBatches(), loadRawMaterials()]);
      setDialog(null); setNotice("Materials issued to production");
    }, initial);
  };
  const complete = (batch: BatchT) => ask(`Complete batch · ${batch.productName}`, [field("actualOutput","Actual sellable output (packs)","number"),field("rejectedQty","Rejected / wastage (packs)","number",undefined,false),field("rejectReason","Reject reason","text",undefined,false)], async v => {
    const actualOutput = numeric(v,"actualOutput");
    if (actualOutput < 0) throw new Error("Output cannot be negative");
    const updated = await completeBatchApi(batch.id, { actualOutput, rejectedQty: v.rejectedQty ? numeric(v,"rejectedQty") : undefined, rejectReason: val(v,"rejectReason") || undefined });
    if (updated.actualOutput) {
      await recordProductOutput(batch.productId, { qty: updated.actualOutput, refType: "batch", refId: batch.id, date: today() });
    }
    await Promise.all([loadBatches(), loadProducts()]);
    setDialog(null); setNotice("Batch completed; finished stock updated");
  }, {actualOutput:batch.plannedQty,rejectedQty:0});
  const editBom = async (product: ProductT) => {
    const bom = await getBom(product.id);
    const lineFields = [1,2,3].flatMap(n => [
      field(`material${n}`, n===1?"Material":`Material (line ${n})`, "select", rawMaterials.map(materialLabel), false),
      field(`qtyPerUnit${n}`, n===1?"Qty per pack":`Qty per pack (line ${n})`, "number", undefined, false),
    ]);
    const initial: Row = {};
    bom.lines.slice(0,3).forEach((l,i) => { initial[`material${i+1}`] = `${l.material} · ${l.materialName} (${l.unit})`; initial[`qtyPerUnit${i+1}`] = l.qtyPerUnit; });
    ask(`Bill of materials · ${product.name}`, lineFields, async v => {
      const lines = [1,2,3].map(n => ({ materialId: val(v,`material${n}`) ? parseOptionId(val(v,`material${n}`)) : "", qtyPerUnit: numeric(v,`qtyPerUnit${n}`) })).filter(l => l.materialId && l.qtyPerUnit > 0);
      await saveBom(String(product.id), { productName: String(product.name), lines });
      setDialog(null); setNotice("Bill of materials saved");
    }, initial);
  };
  const addSimple = (key: string, title: string, fields: Field[], prefix: string) => ask(title, fields, v => change(next => {next[key].unshift({...v,id:id(prefix,next[key],1)});}), fields.some(x=>x.key==="date")?{date:today()}:{});
  const adjustProduct = (p: ProductT) => ask(`Stock adjustment · ${p.name}`, [field("qty","Adjustment (+ or -)","number"),field("reason","Reason"),field("date","Date","date")], async v => {
    await adjustProductStock(p.id, { qty: numeric(v,"qty"), reason: String(v.reason), date: val(v,"date") });
    await loadProducts();
    setDialog(null); setNotice("Stock adjusted and ledger updated");
  }, {date:today()});
  const toggleProductStatus = (p: ProductT) => updateProduct(p.id, { status: p.status === "active" ? "inactive" : "active" }).then(async () => { await loadProducts(); setNotice(p.status === "active" ? "Product deactivated" : "Product activated"); }).catch(err => setNotice(err instanceof Error ? err.message : "Could not update product"));
  const productLedger = async (p: ProductT) => {
    const entries = await getProductLedger(p.id);
    setDialog({ title: `${p.name} ledger`, detail: { entries: entries.map(e => `${e.date}: ${e.type} ${e.qty > 0 ? "+" : ""}${e.qty}${e.reason ? ` (${e.reason})` : ""}`).join(" | ") || "No recent movements" } });
  };
  const addProduct = () => ask("Add product", [field("name","Product name"),field("size","Pack size"),field("sku","SKU","text",undefined,false),field("price","Selling price (₹)","number"),field("cost","Unit cost (₹)","number",undefined,false),field("reorderLevel","Reorder level","number",undefined,false),field("openingStock","Opening stock","number",undefined,false)], async v => {
    await createProduct({ name: String(v.name), size: String(v.size), sku: val(v,"sku")||undefined, price: numeric(v,"price"), cost: v.cost ? numeric(v,"cost") : undefined, reorderLevel: v.reorderLevel ? numeric(v,"reorderLevel") : undefined, openingStock: v.openingStock ? numeric(v,"openingStock") : undefined });
    await loadProducts();
    setDialog(null); setNotice("Product added");
  });
  const editProduct = (p: ProductT) => ask(`Edit ${p.name}`, [field("name","Product name"),field("size","Pack size"),field("sku","SKU","text",undefined,false),field("price","Selling price (₹)","number"),field("cost","Unit cost (₹)","number"),field("reorderLevel","Reorder level","number",undefined,false)], async v => {
    await updateProduct(p.id, { name: String(v.name), size: String(v.size), sku: val(v,"sku")||undefined, price: numeric(v,"price"), cost: numeric(v,"cost"), reorderLevel: v.reorderLevel !== "" ? numeric(v,"reorderLevel") : undefined });
    await loadProducts();
    setDialog(null); setNotice("Product updated");
  }, { name: p.name, size: p.size, sku: p.sku||"", price: p.price, cost: p.cost, reorderLevel: p.reorderLevel });
  const addRawMaterial = () => ask("Add raw material", [field("name","Item name"),field("category","Category","text",undefined,false),field("unit","Unit"),field("openingStock","Opening stock","number",undefined,false),field("reorderLevel","Reorder level","number",undefined,false),field("cost","Unit cost (₹)","number",undefined,false)], async v => {
    await createRawMaterial({ name: String(v.name), category: val(v,"category")||undefined, unit: String(v.unit), openingStock: v.openingStock ? numeric(v,"openingStock") : undefined, reorderLevel: v.reorderLevel ? numeric(v,"reorderLevel") : undefined, cost: v.cost ? numeric(v,"cost") : undefined });
    await loadRawMaterials();
    setDialog(null); setNotice("Raw material added");
  });
  const editRawMaterial = (m: RawMaterialT) => ask(`Edit ${m.name}`, [field("name","Item name"),field("category","Category","text",undefined,false),field("unit","Unit"),field("reorderLevel","Reorder level","number",undefined,false)], async v => {
    await updateRawMaterial(m.id, { name: String(v.name), category: val(v,"category")||undefined, unit: String(v.unit), reorderLevel: v.reorderLevel !== "" ? numeric(v,"reorderLevel") : undefined });
    await loadRawMaterials();
    setDialog(null); setNotice("Raw material updated");
  }, { name: m.name, category: m.category||"", unit: m.unit, reorderLevel: m.reorderLevel });
  const adjustRaw = (m: RawMaterialT) => ask(`Stock adjustment · ${m.name}`, [field("qty","Adjustment (+ or -)","number"),field("reason","Reason"),field("date","Date","date")], async v => {
    await adjustRawMaterialStock(m.id, { qty: numeric(v,"qty"), reason: String(v.reason), date: val(v,"date") });
    await loadRawMaterials();
    setDialog(null); setNotice("Stock adjusted and ledger updated");
  }, {date:today()});
  const toggleRawMaterialStatus = (m: RawMaterialT) => updateRawMaterial(m.id, { status: m.status === "active" ? "inactive" : "active" }).then(async () => { await loadRawMaterials(); setNotice(m.status === "active" ? "Raw material deactivated" : "Raw material activated"); }).catch(err => setNotice(err instanceof Error ? err.message : "Could not update raw material"));
  const rawMaterialLedger = async (m: RawMaterialT) => {
    const entries = await getRawMaterialLedger(m.id);
    setDialog({ title: `${m.name} ledger`, detail: { entries: entries.map(e => `${e.date}: ${e.type} ${e.qty > 0 ? "+" : ""}${e.qty}${e.reason ? ` (${e.reason})` : ""}`).join(" | ") || "No recent movements" } });
  };
  const returnProduct = () => ask("Record product return", [field("shop","Shop","select",shops.map(shopLabel)),field("product","Product","select",products.map(productLabel)),field("qty","Packs returned","number"),field("condition","Condition","select",["Sellable","Damaged"]),field("date","Date","date")], async v => {
    const qty = numeric(v,"qty");
    if (qty <= 0) throw new Error("Packs must be positive");
    await createReturn({ shopId: parseOptionId(val(v,"shop")), productId: parseOptionId(val(v,"product")), qty, condition: v.condition === "Damaged" ? "Damaged" : "Sellable", date: val(v,"date") });
    await Promise.all([loadReturns(), loadProducts(), loadShops()]);
    setDialog(null); setNotice("Return recorded; customer credit applied");
  }, {date:today()});
  const settlement = () => ask("Create settlement submission", [field("driver","Driver","select",drivers.map(d=>d.name)),field("date","Date","date"),field("closing","Closing stock (packs)","number",undefined,false),field("cash","Cash handed over (₹)","number"),field("digital","Digital receipts (₹)","number")], async v => {
    await createDriverSettlement({ driverName: String(v.driver), date: val(v,"date"), closingStock: v.closing ? numeric(v,"closing") : undefined, cashHandedOver: numeric(v,"cash"), digitalReceipts: numeric(v,"digital") });
    await loadSettlements();
    setDialog(null); setNotice("Settlement submitted for approval");
  }, {date:today()});
  const setSettlement = (row: DriverSettlementT, approve: boolean) => (approve ? approveDriverSettlement(row.id) : rejectDriverSettlement(row.id)).then(async () => { await Promise.all([loadSettlements(), loadCollections()]); setNotice(`Settlement ${approve ? "approved" : "rejected"}`); }).catch(err => setNotice(err instanceof Error ? err.message : "Could not update settlement"));
  const exportCSV = (rows: Row[], filename: string, emptyHeaders: string[] = []) => {const keys=[...new Set(rows.flatMap(Object.keys))];const csv=[(keys.length?keys:emptyHeaders).map(k=>`"${k.replaceAll('"','""')}"`).join(","),...rows.map(r=>keys.map(k=>`"${val(r,k).replaceAll('"','""')}"`).join(","))].join("\r\n");const a=document.createElement("a");const url=URL.createObjectURL(new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"}));a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),0);};
  const totalSales=invoices.reduce((t,i)=>t+i.total,0), collections=collectionRecords.reduce((t,c)=>t+c.amount,0), dues=shops.reduce((t,s)=>t+s.balance,0), finished=products.reduce((t,p)=>t+p.stock,0), supplierBalance=suppliers.reduce((t,s)=>t+s.balance,0), expenses=sum(db.expenses,"amount"), returnCredits=returnRecords.reduce((t,r)=>t+r.credit,0);
  const purchaseValue = purchases.reduce((t,p)=>t+p.total,0);
  const lowStockCount = rawMaterials.filter(m=>m.reorderLevel>0&&m.stock<m.reorderLevel).length + products.filter(p=>p.reorderLevel>0&&p.stock<p.reorderLevel).length;
  const count = (status: string) => orders.filter(o => o.status === status.toLowerCase()).length;
  const cards = (items: [string,string,string][]) => <div className="erp-cards">{items.map(([label,value,sub])=><div className="erp-card" key={label}><div className="erp-card-label">{label}<span>▦</span></div><strong>{value}</strong><small>{sub}</small></div>)}</div>;
  const table = (rows: Row[], columns: [string, (row: Row) => React.ReactNode][], actions?: (row: Row) => React.ReactNode) => {const shown=rows.filter(r=>(filter==="All"||r.status===filter)&&Object.values(r).join(" ").toLowerCase().includes(search.toLowerCase()));return <section className="erp-list-panel"><div className="erp-list-head"><div><h2>{page === "Dashboard" ? "Recent sales invoices" : page === "Godown inventory" ? stockTab : page}</h2><p>{shown.length} of {rows.length} record{rows.length===1?"":"s"}</p></div><div className="erp-table-tools"><input aria-label={`Search ${page.toLowerCase()}`} placeholder="Search records" value={search} onChange={e=>setSearch(e.target.value)}/><button className="erp-button" onClick={()=>window.print()}>Print</button><button className="erp-button" onClick={()=>exportCSV(shown,`${page.toLowerCase().replaceAll(/[^a-z0-9]+/g,"-")}.csv`,columns.map(([h])=>h))}>Export CSV</button></div></div><div className="erp-table-wrap"><table><thead><tr>{columns.map(([h])=><th key={h}>{h}</th>)}{actions&&<th>Actions</th>}</tr></thead><tbody>{shown.length?shown.map((r,i)=><tr key={val(r,"id")||i}>{columns.map(([h,render])=><td key={h}>{render(r)}</td>)}{actions&&<td className="erp-actions">{actions(r)}</td>}</tr>):<tr><td colSpan={columns.length+(actions?1:0)} className="erp-empty">No records to display.</td></tr>}</tbody></table></div><div className="erp-count">Showing {shown.length} record{shown.length===1?"":"s"}</div></section>};
  const text = (key: string): [string,(r:Row)=>React.ReactNode] => [key[0].toUpperCase()+key.slice(1),(r)=>val(r,key)||"—"];
  const amount = (key: string, label?: string): [string,(r:Row)=>React.ReactNode] => [label||key[0].toUpperCase()+key.slice(1),(r)=>money(numeric(r,key))];
  const badge = (r: Row) => <span className={`erp-badge erp-${val(r,"status").toLowerCase().replaceAll(" ","-")}`}>{r.status}</span>;
  const button = (label: string, fn: () => void, primary=false) => <button className={primary?"erp-primary":"erp-button"} onClick={fn}>{label}</button>;
  const heading = (title: string, sub: string, buttons?: React.ReactNode) => <div className="erp-heading"><div><h1>{title}</h1><p>{sub}</p></div><div className="erp-heading-actions">{buttons}</div></div>;
  const filters = (items: string[]) => <div className="erp-filters">{items.map(x=><button key={x} className={filter===x?"active":""} onClick={()=>setFilter(x)}>{x}</button>)}</div>;
  const view = (r: Row) => button("View",()=>detail(r));
  const dashboard = <>{heading("Operations dashboard","Manufacturing, warehouse and distribution overview.",<><span className="erp-date">▣ &nbsp;{displayDate}</span>{button("＋ New purchase",purchase,true)}</>)}{cards([["Total sales",money(totalSales),`${invoices.length} invoices generated`],["Collections",money(collections),`${collectionRecords.length} receipts recorded`],["Customer dues",money(dues),`${shops.filter(s=>s.balance>0).length} customers with balance`],["Finished goods",`${finished} packs`,"Single godown stock"]])}<div className="erp-grid two"><section className="erp-panel"><h2>Sales & collections</h2><p>All recorded transactions</p><div className="erp-chart"><div className="erp-bars"><i style={{height:`${Math.max(8,totalSales/60)}px`}}/><i style={{height:`${Math.max(8,collections/60)}px`}}/></div></div><div className="erp-chart-labels">{["Sales","Collections"].map(x=><span key={x}>{x}</span>)}</div></section><section className="erp-panel erp-dark"><h2>Financial overview</h2><p>Outstanding supplier balance</p><strong>{money(supplierBalance)}</strong><p>{suppliers.length} supplier accounts</p><hr/><div className="erp-quick"><span>Purchases<br/><b>{money(purchaseValue)}</b></span><span>Operating expenses<br/><b>{money(expenses)}</b></span></div></section></div><div className="erp-grid two"><section className="erp-panel"><h2>Distribution workflow</h2><div className="erp-workflow">{[["Booked","Orders to prepare"],["Prepared","Ready for loading"],["Loaded","On route"],["Delivered","Confirmed"]].map(([s,sub])=><button key={s} onClick={()=>{go("Shop orders");setFilter(s)}}><span>▣</span><strong>{count(s)}</strong><b>{s==="Loaded"?"On route":s}</b><small>{sub}</small></button>)}</div></section><section className="erp-panel"><h2>Needs attention</h2>{[["Pending shop orders",`${count("Booked")} orders to consolidate`,"Shop orders"],["Low inventory",`${lowStockCount} items below reorder level`,"Godown inventory"],["Production batches",`${batches.filter(b=>b.status!=="completed").length} unfinished production plan(s)`,"Manufacturing"],["Driver settlement",`${settlements.filter(s=>s.status==="pending").length} awaiting approval`,"Driver settlement"]].map(([a,b,c])=><div className="erp-attention" key={a}><span>▣</span><div><b>{a}</b><small>{b}</small></div>{button("View",()=>go(c))}</div>)}</section></div><section className="erp-panel"><h2>Recent sales invoices</h2>{table(invoices.slice(0,5).map(i=>({id:i.id,shop:i.shopName,driver:i.driverName,date:i.date,total:i.total}) as Row),[text("id"),text("shop"),text("driver"),text("date"),amount("total","Amount")])}</section></>;
  const renderPage = () => {switch(page){
    case "Dashboard": return dashboard;
    case "Purchases": return <>{heading("Raw material purchases","Record supplier purchases and automatically update raw stock.",button("＋ New purchase",purchase,true))}{cards([["Purchase value",money(purchaseValue),`${purchases.length} purchase entries`],["Supplier balance",money(supplierBalance),"Across all suppliers"],["Raw materials",String(rawMaterials.length),"Active raw material SKUs"],["Suppliers",String(suppliers.length),"Active supplier accounts"]])}{table(purchases.map(p=>({id:p.id,supplier:p.supplierName,invoice:p.invoiceNumber||"—",date:p.date,materials:p.lines.map(l=>`${l.materialName} ${l.qty}${l.unit}`).join(", "),total:p.total}) as Row),[["Purchase ID",r=>r.id],text("supplier"),text("invoice"),text("date"),text("materials"),amount("total")])}</>;
    case "Suppliers": return <>{heading("Suppliers","Supplier profiles, purchase ledger and outstanding accounts.",button("＋ Add supplier",addSupplier,true))}{table(suppliers.map(s=>({id:s.id,name:s.name,contact:s.contactName||s.phone||"—",gstin:s.gstin||"—",location:s.location||"—",status:s.status,balance:s.balance}) as Row),[text("name"),text("contact"),text("gstin"),text("location"),["Status",r=>r.status==="blocked"?<span className="erp-badge erp-low">Blocked</span>:<span className="erp-badge erp-active">Active</span>],amount("balance","Outstanding")],r=>{const s=suppliers.find(x=>x.id===r.id)!;return <>{button("Ledger",()=>void supplierLedger(s))}{button("Pay",()=>paySupplier(s))}{button("Edit",()=>editSupplier(s))}{button(s.status==="active"?"Block":"Activate",()=>toggleSupplierStatus(s))}</>;})}</>;
    case "Manufacturing": {
      const batchRows = batches.map(b=>({id:b.id,product:b.productName,date:b.date,plannedQty:b.plannedQty,actualOutput:b.actualOutput??"—",rejectedQty:b.rejectedQty??"—",cost:b.materialCost,status:b.status[0].toUpperCase()+b.status.slice(1)}) as Row);
      return <>{heading("Manufacturing","Plan batches, issue raw materials and record finished production.",button("＋ Create batch",createBatch,true))}{cards([["Planned",String(batches.filter(b=>b.status==="planned").length),"Awaiting raw material issue"],["Issued",String(batches.filter(b=>b.status==="issued").length),"Materials in production"],["Completed",String(batches.filter(b=>b.status==="completed").length),"Finished batches"],["Finished output",`${batches.reduce((t,b)=>t+(b.actualOutput||0),0)} packs`,"Recorded production output"]])}{filters(["All","Planned","Issued","Completed"])}{table(batchRows,[text("id"),text("product"),text("date"),["Planned qty",r=>r.plannedQty],["Actual output",r=>r.actualOutput],["Rejected",r=>r.rejectedQty],amount("cost","Material cost"),["Status",badge]],r=>{const b=batches.find(x=>x.id===r.id)!;return <>{b.status==="planned"&&button("Issue materials",()=>void issue(b))}{b.status==="issued"&&button("Complete",()=>complete(b))}</>;})}</>;
    }
    case "Godown inventory": {
      const rawRows = rawMaterials.map(m=>({id:m.id,name:m.name,category:m.category||"—",unit:m.unit,stock:m.stock,reorderLevel:m.reorderLevel,cost:m.avgCost,status:m.status}) as Row);
      return <>{heading("Godown inventory","Single godown · raw materials and finished goods kept separately.",<>{stockTab==="Raw materials"&&button("＋ Add raw material",addRawMaterial,true)}</>)}{cards([["Raw materials",`${rawMaterials.length} SKUs`,"Separate raw material stock"],["Finished stock",`${finished} packs`,"Ready for distribution"],["Van stock",`${vanStock.reduce((t,v)=>t+v.qty,0)} packs`,"Across assigned vehicles"],["Low stock",`${lowStockCount} items`,"Below reorder level"]])}<div className="erp-filters">{["Raw materials","Finished goods"].map(x=><button key={x} className={stockTab===x?"active":""} onClick={()=>setStockTab(x)}>{x}</button>)}</div>{stockTab==="Raw materials"?table(rawRows,[["Item",r=>r.name],text("category"),text("unit"),["Available",r=>r.stock],["Reorder level",r=>r.reorderLevel||"—"],amount("cost","Avg cost"),["Status",r=>numeric(r,"stock")<numeric(r,"reorderLevel")?<span className="erp-badge erp-low">Low stock</span>:<span className="erp-badge erp-completed">Confirmed</span>]],r=>{const m=rawMaterials.find(x=>x.id===r.id)!;return <>{button("Ledger",()=>void rawMaterialLedger(m))}{button("Adjust",()=>adjustRaw(m))}{button("Edit",()=>editRawMaterial(m))}{button(m.status==="active"?"Deactivate":"Activate",()=>toggleRawMaterialStatus(m))}</>;}):table(products.map(p=>({id:p.id,name:p.name,size:p.size,stock:p.stock,reorderLevel:p.reorderLevel,cost:p.cost,status:p.status}) as Row),[["Item",r=>r.name],text("size"),["Available",r=>r.stock],["Reorder level",r=>r.reorderLevel||"—"],amount("cost","Unit cost"),["Status",r=>numeric(r,"stock")<numeric(r,"reorderLevel")?<span className="erp-badge erp-low">Low stock</span>:<span className="erp-badge erp-completed">Confirmed</span>]],r=>{const p=products.find(x=>x.id===r.id)!;return <>{button("Ledger",()=>void productLedger(p))}{button("Adjust",()=>adjustProduct(p))}{button(p.status==="active"?"Deactivate":"Activate",()=>toggleProductStatus(p))}</>;})}</>;
    }
    case "Product catalog": return <>{heading("Product catalog","Admin-controlled selling prices, cost and inventory settings.",button("＋ Add product",addProduct,true))}{table(products.map(p=>({id:p.id,name:p.name,size:p.size,sku:p.sku||"—",price:p.price,cost:p.cost,stock:p.stock,status:p.status}) as Row),[text("name"),["SKU",r=>r.sku],text("size"),amount("price","Selling price"),amount("cost","Unit cost"),["Godown stock",r=>r.stock],["Status",r=>r.status==="inactive"?<span className="erp-badge erp-low">Inactive</span>:<span className="erp-badge erp-active">Active</span>]],r=>{const p=products.find(x=>x.id===r.id)!;return <>{button("Edit",()=>editProduct(p))}{button("Bill of materials",()=>void editBom(p))}{button(p.status==="active"?"Deactivate":"Activate",()=>toggleProductStatus(p))}</>;})}</>;
    case "Shops & customers": return <>{heading("Shops & customers","Retail customer records, routes and account ledgers.",button("＋ Add shop",addShop,true))}{cards([["Total shops",String(shops.length),"Assigned customer records"],["Customer dues",money(dues),"Outstanding balances"],["Payments received",money(collections),"Across payment methods"],["Invoiced sales",money(totalSales),`${invoices.length} invoices`]])}{table(shops.map(s=>({id:s.id,name:s.name,location:s.location||"—",driver:s.driverName||"—",contact:s.contactName||s.phone||"—",status:s.status,balance:s.balance}) as Row),[text("name"),text("location"),text("driver"),["Contact",r=>r.contact],["Status",r=>r.status==="blocked"?<span className="erp-badge erp-low">Blocked</span>:<span className="erp-badge erp-active">Active</span>],amount("balance","Outstanding")],r=>{const s=shops.find(x=>x.id===r.id)!;return <>{button("Ledger",()=>void shopLedger(s))}{button("Collect",()=>collect(s))}{button("Edit",()=>editShop(s))}{button(s.status==="active"?"Block":"Activate",()=>toggleShopStatus(s))}</>;})}</>;
    case "Shop orders": {
      const orderRows = orders.map(o=>({id:o.id,shop:o.shopName,driver:o.driverName,date:o.date,packs:o.lines.reduce((t,l)=>t+l.qty,0),total:o.total,status:o.status[0].toUpperCase()+o.status.slice(1)}) as Row);
      return <>{heading("Shop orders","Consolidate next-day orders and prepare delivery-wise picking lists.",<>{button("＋ New order",createOrder,true)}{button("Consolidate demand",()=>setDialog({title:"Consolidated demand",detail:Object.fromEntries(products.map(p=>[`${p.name} ${p.size}`,orders.filter(o=>o.status==="booked").flatMap(o=>o.lines).filter(l=>l.product===p.id).reduce((t,l)=>t+l.qty,0)+" packs"]))}))}</>)}{cards([["Booked",String(count("Booked")),"Awaiting preparation"],["Prepared",String(count("Prepared")),"Ready for van loading"],["Loaded",String(count("Loaded")),"On assigned routes"],["Delivered",String(count("Delivered")),"Confirmed deliveries"]])}{filters(["All","Booked","Prepared","Loaded","Delivered"])}{table(orderRows,[["Order",r=>r.id],text("shop"),text("driver"),["Delivery date",r=>r.date],["Packs",r=>r.packs],amount("total","Order value"),["Status",badge]],r=>{const o=orders.find(x=>x.id===r.id)!;return <>{view(r)}{o.status==="booked"&&<>{button("Prepare",()=>prepare(o))}{button("Cancel",()=>cancel(o))}</>}{o.status==="prepared"&&button("Cancel",()=>cancel(o))}</>;})}</>;
    }
    case "Van loading": return <>{heading("Van loading","Verify picking lists and transfer finished goods from godown to van.",button("＋ New van load",()=>assignVanLoad(),true))}<div className="erp-grid two">{drivers.map(d=><section className="erp-panel" key={d.id}><h2>{d.name} · {d.vehicle||"—"}</h2><p>{d.route||"—"}</p><span className="erp-badge erp-active">{d.status}</span><div className="erp-quick"><span>Prepared orders<br/><b>{orders.filter(o=>o.driverName===d.name&&o.status==="prepared").length}</b></span><span>Available packs<br/><b>{vanStock.filter(v=>v.driverName===d.name).reduce((t,v)=>t+v.qty,0)}</b></span></div>{button("View van stock",()=>detail(Object.fromEntries(vanStock.filter(v=>v.driverName===d.name).map(v=>[v.productName,`${v.qty} packs`])),`${d.name} van stock`))}{button("Assign stock",()=>assignVanLoad(d.name))}</section>)}</div><section className="erp-panel"><h2>Van stock by driver</h2>{table(vanStock.map(v=>({id:v.id,driver:v.driverName,product:v.productName,qty:v.qty}) as Row),[text("driver"),text("product"),["Packs",r=>r.qty]],r=>{const v2=vanStock.find(x=>x.id===r.id)!;return button("Return to godown",()=>returnVan(v2));})}</section></>;
    case "Deliveries": {
      const deliverable = orders.filter(o=>o.status==="loaded"||o.status==="delivered");
      const rows = deliverable.map(o=>({id:o.id,shop:o.shopName,driver:o.driverName,date:o.date,ordered:o.lines.reduce((t,l)=>t+l.qty,0),actual:o.lines.reduce((t,l)=>t+(l.deliveredQty??0),0),status:o.status[0].toUpperCase()+o.status.slice(1)}) as Row);
      return <>{heading("Deliveries","Track assigned van deliveries and confirm actual quantities.")}{filters(["All","Loaded","Delivered"])}{table(rows,[["Order",r=>r.id],["Customer",r=>r.shop],text("driver"),text("date"),["Ordered",r=>r.ordered],["Actual",r=>r.status==="Delivered"?r.actual:"—"],["Invoice",r=>{const inv=invoices.find(x=>x.order===r.id);return inv?money(inv.total):"—"}],["Status",badge]],r=>{const o=deliverable.find(x=>x.id===r.id)!;return o.status==="loaded"?button("Confirm delivery",()=>deliver(o)):button("Invoice",()=>{const inv=invoices.find(x=>x.order===o.id);if(inv)detail(inv as unknown as Row);});})}</>;
    }
    case "Drivers & vans": return <>{heading("Drivers & vans","Manage driver accounts, assigned vehicles and distribution routes.",button("＋ Add driver",addDriver,true))}{table(drivers.map(d=>({id:d.id,name:d.name,phone:d.phone,vehicle:d.vehicle||"—",route:d.route||"—",status:d.status}) as Row),[text("name"),text("phone"),text("vehicle"),text("route"),["Shops",r=>shops.filter(s=>s.driverName===r.name).length],["Van stock",r=>`${vanStock.filter(v=>v.driverName===r.name).reduce((t,v)=>t+v.qty,0)} packs`],["Status",r=>r.status==="inactive"?<span className="erp-badge erp-low">Inactive</span>:<span className="erp-badge erp-active">Active</span>]],r=>{const d=drivers.find(x=>x.id===r.id)!;return <>{button("Van stock",()=>detail(Object.fromEntries(vanStock.filter(v=>v.driverName===d.name).map(v=>[v.productName,`${v.qty} packs`])),`${d.name} van stock`))}{button("Edit",()=>editDriver(d))}{button("Reset PIN",()=>resetPin(d))}{button(d.status==="active"?"Deactivate":"Activate",()=>toggleDriverStatus(d))}</>;})}</>;
    case "Product returns": return <>{heading("Product returns","Track sellable and damaged products with customer credit adjustments.",button("＋ Record return",returnProduct,true))}{cards([["Returned packs",`${returnRecords.reduce((t,r)=>t+r.qty,0)}`,"Customer returns"],["Damaged packs",`${returnRecords.filter(r=>r.condition==="Damaged").reduce((t,r)=>t+r.qty,0)}`,"Quarantined stock"],["Return credits",money(returnCredits),"Applied to customer ledger"],["Return records",`${returnRecords.length}`,"Recorded returns"]])}{table(returnRecords.map(r=>({id:r.id,shop:r.shopName,product:r.productName,condition:r.condition,driver:r.driverName||"—",qty:r.qty,credit:r.credit,date:r.date}) as Row),[text("id"),text("shop"),text("product"),text("condition"),text("driver"),["Qty",r=>r.qty],amount("credit"),text("date")])}</>;
    case "Invoices": {
      const invoiceRows = invoices.map(i=>({id:i.id,shop:i.shopName,driver:i.driverName,date:i.date,total:i.total,balance:shops.find(s=>s.id===i.shop)?.balance??0}) as Row);
      return <>{heading("Invoices","Automatically generated bills based on actual delivered quantities.",button("Export CSV",()=>exportCSV(invoiceRows,"invoices.csv")))}{table(invoiceRows,[["Invoice",r=>r.id],text("shop"),text("driver"),text("date"),amount("total","Bill total"),["Current shop balance",r=>money(numeric(r,"balance"))]],r=>{const s=shops.find(x=>x.name===r.shop);return <>{view(r)}{s&&button("Collect",()=>collect(s))}</>;})}</>;
    }
    case "Collections": return <>{heading("Payment collections","Record cash, UPI and bank transfer receipts against customer balances.",button("＋ Record payment",()=>collect(),true))}{cards([["Total received",money(collections),`${collectionRecords.length} receipts`],["Cash",money(collectionRecords.filter(c=>c.method==="Cash").reduce((t,c)=>t+c.amount,0)),"Cash receipts"],["UPI",money(collectionRecords.filter(c=>c.method==="UPI").reduce((t,c)=>t+c.amount,0)),"Digital receipts"],["Bank transfer",money(collectionRecords.filter(c=>c.method==="Bank transfer").reduce((t,c)=>t+c.amount,0)),"Bank receipts"]])}{table(collectionRecords.map(c=>({id:c.id,shop:c.shopName,driver:c.driverName||"—",method:c.method,date:c.date,amount:c.amount}) as Row),[["Receipt",r=>r.id],text("shop"),text("driver"),text("method"),text("date"),amount("amount")],r=>button("Receipt",()=>detail(r)))}</>;
    case "Driver settlement": return <>{heading("Driver settlements","Reconcile stock, cash and digital receipts, then approve or reject submitted settlements.",button("＋ Create settlement",settlement,true))}{cards([["Awaiting approval",String(settlements.filter(s=>s.status==="pending").length),"Pending review"],["Approved",String(settlements.filter(s=>s.status==="approved").length),"Completed reconciliation"],["Cash collected",money(collectionRecords.filter(c=>c.method==="Cash").reduce((t,c)=>t+c.amount,0)),"All drivers"],["Digital collected",money(collectionRecords.filter(c=>c.method!=="Cash").reduce((t,c)=>t+c.amount,0)),"UPI and bank transfer"]])}<section className="erp-panel"><h2>Settlement submissions</h2>{table(settlements.map(s=>({id:s.id,driver:s.driverName,date:s.date,closing:s.closingStock??"—",cashVariance:s.cashVariance,digitalVariance:s.digitalVariance,status:s.status[0].toUpperCase()+s.status.slice(1)}) as Row),[text("id"),text("driver"),text("date"),["Closing stock",r=>r.closing],amount("cashVariance","Cash variance"),amount("digitalVariance","Digital variance"),["Status",badge]],r=>{const s=settlements.find(x=>x.id===r.id)!;return s.status==="pending"?<>{button("Approve",()=>setSettlement(s,true))}{button("Reject",()=>setSettlement(s,false))}</>:null;})}</section></>;
    case "Expenses": return <>{heading("Expenses","Record operating expenses for financial reporting.",button("＋ Add expense",()=>addSimple("expenses","Add expense",[field("category","Category"),field("description","Description"),field("amount","Amount (₹)","number"),field("date","Date","date")],"EXP"),true))}{cards([["Operating expenses",money(expenses),`${db.expenses.length} expense records`]])}{table(db.expenses,[["Expense",r=>r.id],text("category"),text("description"),text("date"),amount("amount")])}</>;
    case "Reports": return <ReportsView
      invoices={invoices.map(i=>({id:i.id,shop:i.shopName,driver:i.driverName,order:i.order,date:i.date,total:i.total}) as Row)}
      suppliers={suppliers.map(s=>({id:s.id,name:s.name,status:s.status,balance:s.balance}) as Row)}
      shops={shops.map(s=>({id:s.id,name:s.name,driver:s.driverName||"—",status:s.status,balance:s.balance}) as Row)}
      rawMaterials={rawMaterials.map(m=>({id:m.id,name:m.name,stock:m.stock,avgCost:m.avgCost}) as Row)}
      products={products.map(p=>({id:p.id,name:p.name,stock:p.stock,cost:p.cost}) as Row)}
      batches={batches.map(b=>({id:b.id,product:b.productName,date:b.date,plannedQty:b.plannedQty,actualOutput:b.actualOutput??0,rejectedQty:b.rejectedQty??0,status:b.status[0].toUpperCase()+b.status.slice(1)}) as Row)}
    />;
    case "Users & permissions": return <>
      {heading("Users & permissions", "Manage real sign-in accounts and the staff role each one uses server-side.", button("＋ Add user", addAccount, true))}
      <p className="erp-note">Staff role controls both what the sidebar shows and what the server will actually let the account do.</p>
      {accountsError && <p className="erp-error" role="alert">{accountsError}</p>}
      {table(accounts, [text("name"), text("email"), text("role"), text("staffRole"), ["Status", badge]], row => button("Edit", () => editAccount(row)))}
      <section className="erp-panel"><h2>Staff role access</h2>{[["Super Admin / Admin","Every module, plus user management (Admin sign-in level only)"],["Production Staff","Manufacturing, bill of materials, godown inventory"],["Warehouse Staff","Godown inventory, shop orders, van loading, deliveries"],["Accountant","Suppliers, shops, invoices, collections, driver settlement, expenses, reports"]].map(([a,b])=><div className="erp-line" key={a}><span>{a}</span><b>{b}</b></div>)}</section>
    </>;
    case "Audit log": return <>{heading("Audit log","Who changed what, across every module — admin only.")}{auditError && <p className="erp-error" role="alert">{auditError}</p>}{table(auditLog, [text("entity"),text("entityId"),text("action"),text("userName"),["When",r=>new Date(String(r.at)).toLocaleString("en-IN")]])}</>;
    case "Settings": return <>{heading("Settings","Company configuration.")}<div className="erp-grid two"><section className="erp-panel"><h2>Company & pricing</h2>{[["Company","KN Chips"],["Tax rate","0%"],["Discount rate","0%"],["Warehouse","Single godown"]].map(([a,b])=><div className="erp-line" key={a}><span>{a}</span><b>{b}</b></div>)}{button("Edit configuration",()=>setNotice("Company settings are currently fixed"))}</section><section className="erp-panel"><h2>Data storage</h2><p>ERP records are shared through MongoDB. The driver prototype uses separate records.</p>{demoResetAllowed && button("Reset demo data",()=>setDialog({title:"Reset demo data?",detail:{warning:"This replaces shared ERP records for everyone with the original demo data."},save:resetData}))}</section></div></>;
  }};
  const visible = useMemo(() => {
    let base: string[][];
    if (staffRole === "Super Admin" || staffRole === null) base = groups;
    else if (staffRole === "Admin") base = groups.map(group => group.filter(name => !["Users & permissions", "Audit log", "Settings"].includes(name)));
    else {
      const allowed: Record<string, string[]> = {
        "Production Staff": ["Dashboard", "Manufacturing", "Godown inventory", "Product catalog"],
        "Warehouse Staff": ["Dashboard", "Godown inventory", "Shop orders", "Van loading", "Deliveries"],
        Accountant: ["Dashboard", "Suppliers", "Shops & customers", "Invoices", "Collections", "Driver settlement", "Expenses", "Reports"],
      };
      base = groups.map(group => [group[0], ...group.slice(1).filter(name => allowed[staffRole]?.includes(name))]);
    }
    if (accountRole !== "admin") base = base.map(group => group.filter(name => name !== "Users & permissions" && name !== "Audit log"));
    return base.filter(group => group.length > 1);
  }, [staffRole, accountRole]);  if (!ready || loadError) return <div className="erp-state"><h1>KN Chips ERP</h1><p>{loadError || "Loading shared ERP records…"}</p>{loadError && <button onClick={()=>void load()}>Retry</button>}</div>;
  return <div className="erp"><aside className="erp-sidebar"><div className="erp-brand"><div>KN</div><span><b>KN Chips</b><small>OPERATIONS ERP</small></span></div><nav>{visible.map(group=><div className="erp-nav-group" key={group[0]}><small>{group[0]}</small>{group.slice(1).map(name=><button key={name} className={page===name?"active":""} onClick={()=>go(name)}><span className="erp-nav-icon">{({Dashboard:"⌂",Purchases:"▤",Suppliers:"♧",Manufacturing:"♙","Godown inventory":"⬡","Product catalog":"◇","Shops & customers":"▣","Shop orders":"⊞","Van loading":"▰",Deliveries:"♧","Drivers & vans":"♙","Product returns":"↶",Invoices:"▤",Collections:"▣","Driver settlement":"▤",Expenses:"▣",Reports:"▥","Users & permissions":"♙","Audit log":"▥",Settings:"⚙"} as Record<string,string>)[name]}</span>{name}{name==="Shop orders"&&count("Booked")>0&&<em>{count("Booked")}</em>}</button>)}</div>)}</nav><div className="erp-profile"><span>KN</span><div><b>{staffRole || "…"}</b><small>Shared workspace</small></div></div></aside><main className="erp-main"><header className="erp-top"><div>Workspace <span>›</span> <strong>{page}</strong></div><div className="erp-top-right"><span className="erp-badge erp-active">{staffRole || "…"}</span><button title="Notifications" onClick={()=>setNotice("No new notifications")}>♧</button><button className="erp-signout" onClick={()=>void signOut()}>Sign out</button><span className="erp-avatar">KN</span></div></header><div className="erp-content">{renderPage()}</div></main>{notice&&<div className="erp-toast" role="status">{notice}</div>}{dialog&&<div className="erp-modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setDialog(null)}}><div className="erp-modal" role="dialog" aria-modal="true" aria-label={dialog.title}><div className="erp-modal-head"><h2>{dialog.title}</h2><button aria-label="Close" onClick={()=>setDialog(null)}>×</button></div>{dialog.fields?<ERPForm dialog={dialog} onCancel={()=>setDialog(null)}/>:<div className="erp-detail">{Object.entries(dialog.detail||{}).map(([k,v])=><div className="erp-line" key={k}><span>{k.replace(/([A-Z])/g," $1")}</span><b>{String(v)}</b></div>)}{dialog.save&&<div className="erp-modal-actions">{button("Cancel",()=>setDialog(null))}{button("Reset demo data",()=>dialog.save!({}),true)}</div>}</div>}</div></div>}</div>;
}

function ERPForm({dialog,onCancel}:{dialog:Dialog;onCancel:()=>void}) {
  const [values,setValues]=useState<Row>(dialog.values||{});
  const [error,setError]=useState("");
  return <form onSubmit={async e=>{e.preventDefault();try{await dialog.save?.(values)}catch(err){setError(err instanceof Error?err.message:"Could not save")}}}><div className="erp-form">{dialog.fields?.map(f=><label key={f.key}>{f.label}{f.type==="select"?<select required={f.required} value={val(values,f.key)} onChange={e=>setValues({...values,[f.key]:e.target.value})}><option value="">Select {f.label.toLowerCase()}</option>{f.options?.map(x=><option key={x} value={x}>{x}</option>)}</select>:<input required={f.required} type={f.type||"text"} step={f.type==="number"?"any":undefined} value={val(values,f.key)} onChange={e=>setValues({...values,[f.key]:e.target.value})}/>}</label>)}</div>{error&&<p className="erp-error">{error}</p>}<div className="erp-modal-actions"><button type="button" className="erp-button" onClick={onCancel}>Cancel</button><button type="submit" className="erp-primary">Save</button></div></form>;
}




















