import { apiJson } from "./client-api";

export type Supplier = {
  id: string;
  name: string;
  contactName?: string;
  phone?: string;
  gstin?: string;
  location?: string;
  creditLimit?: number;
  bankDetails?: string;
  status: "active" | "blocked";
  openingBalance: number;
  notes?: string;
  balance: number;
};
export type LedgerEntry = { kind: "purchase" | "payment"; id: string; date: string; amount: number; ref?: string };
export type RawMaterial = {
  id: string;
  name: string;
  category?: string;
  unit: string;
  reorderLevel: number;
  stock: number;
  avgCost: number;
  lastCost: number;
  status: "active" | "inactive";
};
export type StockLedgerEntry = {
  type: string;
  qty: number;
  balanceAfter: number;
  reason?: string;
  date: string;
  userName: string;
};
export type Purchase = {
  id: string;
  supplier: string;
  supplierName: string;
  invoiceNumber?: string;
  date: string;
  lines: Array<{ materialName: string; qty: number; unit: string; rate: number; amount: number }>;
  total: number;
};
export type SupplierPayment = { id: string; supplierName: string; amount: number; method: string; date: string };
export type BomLine = { material: string; materialName: string; qtyPerUnit: number; unit: string };
export type Bom = { productId: string; productName: string; lines: BomLine[] };
export type BatchLine = { materialName: string; qty: number; unit: string; costAtIssue: number };
export type SuggestedLine = { materialId: string; materialName: string; unit: string; qty: number };
export type Batch = {
  id: string;
  productId: string;
  productName: string;
  plannedQty: number;
  date: string;
  status: "planned" | "issued" | "completed";
  lines: BatchLine[];
  materialCost: number;
  actualOutput?: number;
  rejectedQty?: number;
  rejectReason?: string;
};

export const listSuppliers = (params: { q?: string; status?: string } = {}) =>
  apiJson<{ suppliers: Supplier[] }>("GET", `/suppliers?${new URLSearchParams(params as Record<string, string>)}`).then((r) => r.suppliers);
export const createSupplier = (input: Partial<Supplier> & { name: string }) =>
  apiJson<{ supplier: Supplier }>("POST", "/suppliers", input).then((r) => r.supplier);
export const updateSupplier = (id: string, input: Partial<Supplier>) =>
  apiJson<{ supplier: Supplier }>("PATCH", `/suppliers/${id}`, input).then((r) => r.supplier);
export const setSupplierStatus = (id: string, status: "active" | "blocked") =>
  apiJson<{ supplier: Supplier }>("POST", `/suppliers/${id}/status`, { status }).then((r) => r.supplier);
export const getSupplier = (id: string) => apiJson<{ supplier: Supplier; ledger: LedgerEntry[] }>("GET", `/suppliers/${id}`);

export const listRawMaterials = (params: { status?: string } = {}) =>
  apiJson<{ materials: RawMaterial[] }>("GET", `/raw-materials?${new URLSearchParams(params as Record<string, string>)}`).then((r) => r.materials);
export const createRawMaterial = (input: { name: string; category?: string; unit: string; reorderLevel?: number; openingStock?: number; cost?: number }) =>
  apiJson<{ material: RawMaterial }>("POST", "/raw-materials", input).then((r) => r.material);
export const updateRawMaterial = (id: string, input: Partial<RawMaterial>) =>
  apiJson<{ material: RawMaterial }>("PATCH", `/raw-materials/${id}`, input).then((r) => r.material);
export const adjustRawMaterialStock = (id: string, input: { qty: number; reason: string; date?: string }) =>
  apiJson<{ material: RawMaterial }>("POST", `/raw-materials/${id}/adjustments`, input).then((r) => r.material);
export const issueRawMaterial = (id: string, input: { qty: number; refType?: string; refId?: string; date?: string }) =>
  apiJson<{ material: RawMaterial }>("POST", `/raw-materials/${id}/issue`, input).then((r) => r.material);
export const getRawMaterialLedger = (id: string) =>
  apiJson<{ entries: StockLedgerEntry[] }>("GET", `/raw-materials/${id}/ledger`).then((r) => r.entries);

export const listPurchases = (params: { supplier?: string } = {}) =>
  apiJson<{ purchases: Purchase[] }>("GET", `/purchases?${new URLSearchParams(params as Record<string, string>)}`).then((r) => r.purchases);
export const createPurchase = (input: { supplierId: string; invoiceNumber?: string; date: string; lines: Array<{ materialId: string; qty: number; rate: number }> }) =>
  apiJson<{ purchase: Purchase }>("POST", "/purchases", input).then((r) => r.purchase);

export const createSupplierPayment = (input: { supplierId: string; amount: number; method: string; date: string; reference?: string }) =>
  apiJson<{ payment: SupplierPayment }>("POST", "/supplier-payments", input).then((r) => r.payment);

export const getBom = (productId: string) => apiJson<{ bom: Bom }>("GET", `/boms/${productId}`).then((r) => r.bom);
export const saveBom = (productId: string, input: { productName: string; lines: Array<{ materialId: string; qtyPerUnit: number }> }) =>
  apiJson<{ bom: Bom }>("PUT", `/boms/${productId}`, input).then((r) => r.bom);

export const listBatches = () => apiJson<{ batches: Batch[] }>("GET", "/batches").then((r) => r.batches);
export const getBatch = (id: string) => apiJson<{ batch: Batch; suggestedLines: SuggestedLine[] }>("GET", `/batches/${id}`);
export const createBatch = (input: { productId: string; productName: string; plannedQty: number; date: string }) =>
  apiJson<{ batch: Batch; suggestedLines: SuggestedLine[] }>("POST", "/batches", input);
export const issueBatch = (id: string, input: { lines: Array<{ materialId: string; qty: number }> }) =>
  apiJson<{ batch: Batch }>("POST", `/batches/${id}/issue`, input).then((r) => r.batch);
export const completeBatch = (id: string, input: { actualOutput: number; rejectedQty?: number; rejectReason?: string }) =>
  apiJson<{ batch: Batch }>("POST", `/batches/${id}/complete`, input).then((r) => r.batch);

export type Product = {
  id: string;
  name: string;
  size: string;
  sku?: string;
  price: number;
  cost: number;
  stock: number;
  reorderLevel: number;
  status: "active" | "inactive";
};
export type Shop = {
  id: string;
  name: string;
  contactName?: string;
  phone?: string;
  location?: string;
  gstin?: string;
  driverName?: string;
  creditLimit?: number;
  creditDays?: number;
  status: "active" | "blocked";
  openingBalance: number;
  balance: number;
};
export type ShopLedgerEntry = { kind: "invoice" | "collection" | "return"; id: string; date: string; amount: number; ref?: string };
export type OrderLine = { product: string; productName: string; qty: number; rate: number; amount: number; preparedQty?: number; loadedQty?: number; deliveredQty?: number };
export type Order = {
  id: string;
  shop: string;
  shopName: string;
  driverName: string;
  date: string;
  status: "booked" | "prepared" | "loaded" | "delivered" | "cancelled";
  lines: OrderLine[];
  total: number;
};
export type VanStockEntry = { id: string; driverName: string; product: string; productName: string; qty: number };
export type Invoice = { id: string; order: string; shop: string; shopName: string; driverName: string; date: string; lines: Array<{ productName: string; qty: number; rate: number; amount: number }>; total: number };
export type CollectionPayment = { id: string; shopName: string; driverName?: string; amount: number; method: string; date: string };
export type Return = { id: string; shopName: string; driverName?: string; productName: string; qty: number; condition: "Sellable" | "Damaged"; credit: number; date: string };

export const listProducts = (params: { status?: string } = {}) =>
  apiJson<{ products: Product[] }>("GET", `/products?${new URLSearchParams(params as Record<string, string>)}`).then((r) => r.products);
export const createProduct = (input: { name: string; size: string; sku?: string; price: number; cost?: number; reorderLevel?: number; openingStock?: number }) =>
  apiJson<{ product: Product }>("POST", "/products", input).then((r) => r.product);
export const updateProduct = (id: string, input: Partial<Product>) =>
  apiJson<{ product: Product }>("PATCH", `/products/${id}`, input).then((r) => r.product);
export const adjustProductStock = (id: string, input: { qty: number; reason: string; date?: string }) =>
  apiJson<{ product: Product }>("POST", `/products/${id}/adjustments`, input).then((r) => r.product);
export const recordProductOutput = (id: string, input: { qty: number; refType?: string; refId?: string; date?: string }) =>
  apiJson<{ product: Product }>("POST", `/products/${id}/output`, input).then((r) => r.product);
export const getProductLedger = (id: string) => apiJson<{ entries: StockLedgerEntry[] }>("GET", `/products/${id}/ledger`).then((r) => r.entries);

export const listShops = (params: { q?: string; status?: string; driver?: string } = {}) =>
  apiJson<{ shops: Shop[] }>("GET", `/shops?${new URLSearchParams(params as Record<string, string>)}`).then((r) => r.shops);
export const createShop = (input: Partial<Shop> & { name: string }) => apiJson<{ shop: Shop }>("POST", "/shops", input).then((r) => r.shop);
export const updateShop = (id: string, input: Partial<Shop>) => apiJson<{ shop: Shop }>("PATCH", `/shops/${id}`, input).then((r) => r.shop);
export const setShopStatus = (id: string, status: "active" | "blocked") => apiJson<{ shop: Shop }>("POST", `/shops/${id}/status`, { status }).then((r) => r.shop);
export const getShop = (id: string) => apiJson<{ shop: Shop; ledger: ShopLedgerEntry[] }>("GET", `/shops/${id}`);

export const listOrders = (params: { status?: string; shop?: string; driver?: string } = {}) =>
  apiJson<{ orders: Order[] }>("GET", `/orders?${new URLSearchParams(params as Record<string, string>)}`).then((r) => r.orders);
export const createOrder = (input: { shopId: string; date: string; lines: Array<{ productId: string; qty: number }> }) =>
  apiJson<{ order: Order }>("POST", "/orders", input).then((r) => r.order);
export const prepareOrder = (id: string) => apiJson<{ order: Order }>("POST", `/orders/${id}/prepare`).then((r) => r.order);
export const cancelOrder = (id: string) => apiJson<{ order: Order }>("POST", `/orders/${id}/cancel`).then((r) => r.order);
export const loadOrdersForDriver = (driverName: string) => apiJson<{ loaded: number }>("POST", "/orders/load", { driverName });
export const deliverOrder = (id: string, input: { lines: Array<{ productId: string; actualQty: number }>; date?: string }) =>
  apiJson<{ order: Order; invoice: Invoice }>("POST", `/orders/${id}/deliver`, input);

export const listVanStock = (params: { driver?: string } = {}) =>
  apiJson<{ vanStock: VanStockEntry[] }>("GET", `/van-stock?${new URLSearchParams(params as Record<string, string>)}`).then((r) => r.vanStock);
export const returnVanStock = (input: { driverName: string; productId: string; qty: number; date?: string }) =>
  apiJson<{ vanStock: VanStockEntry }>("POST", "/van-stock/return", input).then((r) => r.vanStock);

export const listInvoices = (params: { shop?: string } = {}) =>
  apiJson<{ invoices: Invoice[] }>("GET", `/invoices?${new URLSearchParams(params as Record<string, string>)}`).then((r) => r.invoices);

export const listCollections = (params: { shop?: string } = {}) =>
  apiJson<{ collections: CollectionPayment[] }>("GET", `/collections?${new URLSearchParams(params as Record<string, string>)}`).then((r) => r.collections);
export const createCollection = (input: { shopId: string; amount: number; method: string; date: string; reference?: string }) =>
  apiJson<{ collection: CollectionPayment }>("POST", "/collections", input).then((r) => r.collection);

export const listReturns = (params: { shop?: string } = {}) =>
  apiJson<{ returns: Return[] }>("GET", `/returns?${new URLSearchParams(params as Record<string, string>)}`).then((r) => r.returns);
export const createReturn = (input: { shopId: string; productId: string; qty: number; condition: "Sellable" | "Damaged"; date?: string }) =>
  apiJson<{ return: Return }>("POST", "/returns", input).then((r) => r.return);

export type DriverSettlement = {
  id: string;
  driverName: string;
  date: string;
  closingStock?: number;
  cashHandedOver: number;
  digitalReceipts: number;
  cashCollected: number;
  digitalCollected: number;
  cashVariance: number;
  digitalVariance: number;
  status: "pending" | "approved" | "rejected";
};
export const listDriverSettlements = () => apiJson<{ settlements: DriverSettlement[] }>("GET", "/driver-settlements").then((r) => r.settlements);
export const createDriverSettlement = (input: { driverName: string; date: string; closingStock?: number; cashHandedOver: number; digitalReceipts: number }) =>
  apiJson<{ settlement: DriverSettlement }>("POST", "/driver-settlements", input).then((r) => r.settlement);
export const approveDriverSettlement = (id: string) => apiJson<{ settlement: DriverSettlement }>("POST", `/driver-settlements/${id}/approve`).then((r) => r.settlement);
export const rejectDriverSettlement = (id: string) => apiJson<{ settlement: DriverSettlement }>("POST", `/driver-settlements/${id}/reject`).then((r) => r.settlement);

export type AuditLogEntry = { id: string; entity: string; entityId: string; action: string; userName: string; at: string };
export const listAuditLog = () => apiJson<{ entries: AuditLogEntry[] }>("GET", "/audit-log").then((r) => r.entries);

export type Driver = {
  id: string;
  name: string;
  phone: string;
  vehicle?: string;
  route?: string;
  licenseNumber?: string;
  status: "active" | "inactive";
};
export const listDrivers = () => apiJson<{ drivers: Driver[] }>("GET", "/drivers").then((r) => r.drivers);
export const createDriver = (input: { name: string; phone: string; pin: string; vehicle?: string; route?: string; licenseNumber?: string }) =>
  apiJson<{ driver: Driver }>("POST", "/drivers", input).then((r) => r.driver);
export const updateDriver = (id: string, input: Partial<Driver>) => apiJson<{ driver: Driver }>("PATCH", `/drivers/${id}`, input).then((r) => r.driver);
export const resetDriverPin = (id: string, pin: string) => apiJson<{ driver: Driver }>("POST", `/drivers/${id}/reset-pin`, { pin }).then((r) => r.driver);
