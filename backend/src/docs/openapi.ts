/**
 * Hand-maintained OpenAPI description of this API. It documents the shape of every route this
 * server exposes; it does not generate the routes. Served as JSON at /api/openapi.json and as
 * Swagger UI at /api/docs (see app.ts).
 */
type Schema = Record<string, unknown>;

const errorResponse: Schema = {
  description: "Request rejected",
  content: { "application/json": { schema: { type: "object", properties: { error: { type: "string" } } } } },
};

function ok(description: string, schema: Schema) {
  return { description, content: { "application/json": { schema } } };
}
function created(description: string, schema: Schema) {
  return { description, content: { "application/json": { schema } } };
}
function body(schema: Schema) {
  return { required: true, content: { "application/json": { schema } } };
}
function ref(name: string) {
  return { $ref: `#/components/schemas/${name}` };
}
function idParam(name = "id", description = "The record's id") {
  return { name, in: "path", required: true, schema: { type: "string" }, description };
}
const responses400_401_403_404 = {
  400: errorResponse,
  401: errorResponse,
  403: errorResponse,
  404: errorResponse,
};

const schemas: Record<string, Schema> = {
  Supplier: {
    type: "object",
    properties: {
      id: { type: "string" },
      name: { type: "string" },
      contactName: { type: "string" },
      phone: { type: "string" },
      gstin: { type: "string" },
      location: { type: "string" },
      creditLimit: { type: "number" },
      bankDetails: { type: "string" },
      status: { type: "string", enum: ["active", "blocked"] },
      openingBalance: { type: "number" },
      notes: { type: "string" },
      balance: { type: "number", description: "Computed: openingBalance + purchases - payments" },
    },
  },
  RawMaterial: {
    type: "object",
    properties: {
      id: { type: "string" },
      name: { type: "string" },
      category: { type: "string" },
      unit: { type: "string" },
      reorderLevel: { type: "number" },
      stock: { type: "number" },
      avgCost: { type: "number" },
      lastCost: { type: "number" },
      status: { type: "string", enum: ["active", "inactive"] },
    },
  },
  StockLedgerEntry: {
    type: "object",
    properties: {
      itemType: { type: "string", enum: ["raw", "product"] },
      type: { type: "string" },
      qty: { type: "number" },
      balanceAfter: { type: "number" },
      reason: { type: "string" },
      date: { type: "string" },
      userName: { type: "string" },
    },
  },
  Purchase: {
    type: "object",
    properties: {
      id: { type: "string" },
      supplier: { type: "string" },
      supplierName: { type: "string" },
      invoiceNumber: { type: "string" },
      date: { type: "string" },
      lines: {
        type: "array",
        items: { type: "object", properties: { materialName: { type: "string" }, qty: { type: "number" }, unit: { type: "string" }, rate: { type: "number" }, amount: { type: "number" } } },
      },
      total: { type: "number" },
    },
  },
  SupplierPayment: {
    type: "object",
    properties: { id: { type: "string" }, supplierName: { type: "string" }, amount: { type: "number" }, method: { type: "string", enum: ["Cash", "UPI", "Bank transfer"] }, date: { type: "string" } },
  },
  Bom: {
    type: "object",
    properties: {
      productId: { type: "string" },
      productName: { type: "string" },
      lines: { type: "array", items: { type: "object", properties: { material: { type: "string" }, materialName: { type: "string" }, qtyPerUnit: { type: "number" }, unit: { type: "string" } } } },
    },
  },
  Batch: {
    type: "object",
    properties: {
      id: { type: "string" },
      productId: { type: "string" },
      productName: { type: "string" },
      plannedQty: { type: "number" },
      date: { type: "string" },
      status: { type: "string", enum: ["planned", "issued", "completed"] },
      lines: { type: "array", items: { type: "object", properties: { materialName: { type: "string" }, qty: { type: "number" }, unit: { type: "string" }, costAtIssue: { type: "number" } } } },
      materialCost: { type: "number" },
      actualOutput: { type: "number" },
      rejectedQty: { type: "number" },
      rejectReason: { type: "string" },
    },
  },
  Product: {
    type: "object",
    properties: {
      id: { type: "string" },
      name: { type: "string" },
      size: { type: "string" },
      sku: { type: "string" },
      price: { type: "number" },
      cost: { type: "number" },
      stock: { type: "number" },
      reorderLevel: { type: "number" },
      status: { type: "string", enum: ["active", "inactive"] },
    },
  },
  Shop: {
    type: "object",
    properties: {
      id: { type: "string" },
      name: { type: "string" },
      contactName: { type: "string" },
      phone: { type: "string" },
      location: { type: "string" },
      gstin: { type: "string" },
      driverName: { type: "string" },
      creditLimit: { type: "number" },
      creditDays: { type: "number" },
      status: { type: "string", enum: ["active", "blocked"] },
      openingBalance: { type: "number" },
      balance: { type: "number", description: "Computed: openingBalance + invoices - collections - return credits" },
    },
  },
  Order: {
    type: "object",
    properties: {
      id: { type: "string" },
      shop: { type: "string" },
      shopName: { type: "string" },
      driverName: { type: "string" },
      date: { type: "string" },
      status: { type: "string", enum: ["booked", "prepared", "loaded", "delivered", "cancelled"] },
      lines: {
        type: "array",
        items: {
          type: "object",
          properties: { product: { type: "string" }, productName: { type: "string" }, qty: { type: "number" }, rate: { type: "number" }, amount: { type: "number" }, preparedQty: { type: "number" }, loadedQty: { type: "number" }, deliveredQty: { type: "number" } },
        },
      },
      total: { type: "number" },
    },
  },
  VanStockEntry: {
    type: "object",
    properties: { id: { type: "string" }, driverName: { type: "string" }, product: { type: "string" }, productName: { type: "string" }, qty: { type: "number" } },
  },
  Invoice: {
    type: "object",
    properties: {
      id: { type: "string" },
      order: { type: "string" },
      shop: { type: "string" },
      shopName: { type: "string" },
      driverName: { type: "string" },
      date: { type: "string" },
      lines: { type: "array", items: { type: "object", properties: { productName: { type: "string" }, qty: { type: "number" }, rate: { type: "number" }, amount: { type: "number" } } } },
      total: { type: "number" },
    },
  },
  Collection: {
    type: "object",
    properties: { id: { type: "string" }, shopName: { type: "string" }, driverName: { type: "string" }, amount: { type: "number" }, method: { type: "string", enum: ["Cash", "UPI", "Bank transfer"] }, date: { type: "string" }, reference: { type: "string" } },
  },
  Return: {
    type: "object",
    properties: { id: { type: "string" }, shopName: { type: "string" }, driverName: { type: "string" }, productName: { type: "string" }, qty: { type: "number" }, condition: { type: "string", enum: ["Sellable", "Damaged"] }, credit: { type: "number" }, date: { type: "string" } },
  },
  DriverSettlement: {
    type: "object",
    properties: {
      id: { type: "string" },
      driverName: { type: "string" },
      date: { type: "string" },
      closingStock: { type: "number" },
      cashHandedOver: { type: "number" },
      digitalReceipts: { type: "number" },
      cashCollected: { type: "number", description: "Computed from unsettled collections" },
      digitalCollected: { type: "number" },
      cashVariance: { type: "number" },
      digitalVariance: { type: "number" },
      status: { type: "string", enum: ["pending", "approved", "rejected"] },
    },
  },
  Driver: {
    type: "object",
    properties: {
      id: { type: "string" },
      name: { type: "string" },
      phone: { type: "string" },
      vehicle: { type: "string" },
      route: { type: "string" },
      licenseNumber: { type: "string" },
      status: { type: "string", enum: ["active", "inactive"] },
    },
  },
  AuditLogEntry: {
    type: "object",
    properties: { id: { type: "string" }, entity: { type: "string" }, entityId: { type: "string" }, action: { type: "string" }, userName: { type: "string" }, at: { type: "string" } },
  },
  StaffUser: {
    type: "object",
    properties: {
      id: { type: "string" },
      name: { type: "string" },
      email: { type: "string" },
      role: { type: "string", enum: ["admin", "staff"] },
      staffRole: { type: "string", enum: ["Super Admin", "Admin", "Production Staff", "Warehouse Staff", "Accountant"] },
      active: { type: "boolean" },
    },
  },
};

const paths: Record<string, Schema> = {
  // ---- Staff auth ----
  "/auth/login": {
    post: {
      tags: ["Auth"], summary: "Staff sign in", security: [],
      requestBody: body({ type: "object", required: ["email", "password"], properties: { email: { type: "string" }, password: { type: "string" } } }),
      responses: { 200: ok("Signed in", { type: "object", properties: { user: ref("StaffUser") } }), 401: errorResponse },
    },
  },
  "/auth/logout": { post: { tags: ["Auth"], summary: "Staff sign out", responses: { 204: { description: "Signed out" } } } },
  "/auth/me": { get: { tags: ["Auth"], summary: "Current staff account", responses: { 200: ok("Current user", { type: "object", properties: { user: ref("StaffUser") } }), 401: errorResponse } } },

  // ---- Driver auth ----
  "/driver-auth/login": {
    post: {
      tags: ["Driver App"], summary: "Driver sign in (phone + PIN)", security: [],
      requestBody: body({ type: "object", required: ["phone", "pin"], properties: { phone: { type: "string" }, pin: { type: "string" } } }),
      responses: { 200: ok("Signed in", { type: "object", properties: { driver: ref("Driver") } }), 401: errorResponse },
    },
  },
  "/driver-auth/logout": { post: { tags: ["Driver App"], summary: "Driver sign out", responses: { 204: { description: "Signed out" } } } },
  "/driver-auth/me": { get: { tags: ["Driver App"], summary: "Current driver", security: [{ driverCookieAuth: [] }], responses: { 200: ok("Current driver", { type: "object", properties: { driver: ref("Driver") } }), 401: errorResponse } } },

  // ---- Users (admin) ----
  "/users": {
    get: { tags: ["Users"], summary: "List sign-in accounts (admin only)", responses: { 200: ok("Accounts", { type: "object", properties: { users: { type: "array", items: ref("StaffUser") } } }), 403: errorResponse } },
    post: {
      tags: ["Users"], summary: "Create a sign-in account (admin only)",
      requestBody: body({ type: "object", required: ["name", "email", "password"], properties: { name: { type: "string" }, email: { type: "string" }, password: { type: "string" }, role: { type: "string", enum: ["admin", "staff"] }, staffRole: { type: "string" } } }),
      responses: { 201: created("Created", { type: "object", properties: { user: ref("StaffUser") } }), 409: errorResponse, 403: errorResponse },
    },
  },
  "/users/{id}": {
    patch: {
      tags: ["Users"], summary: "Update a sign-in account (admin only)", parameters: [idParam()],
      requestBody: body({ type: "object", properties: { name: { type: "string" }, role: { type: "string" }, staffRole: { type: "string" }, active: { type: "boolean" } } }),
      responses: { 200: ok("Updated", { type: "object", properties: { user: ref("StaffUser") } }), ...responses400_401_403_404 },
    },
  },

  // ---- Suppliers ----
  "/suppliers": {
    get: { tags: ["Suppliers"], summary: "List suppliers", parameters: [{ name: "q", in: "query", schema: { type: "string" } }, { name: "status", in: "query", schema: { type: "string" } }], responses: { 200: ok("Suppliers", { type: "object", properties: { suppliers: { type: "array", items: ref("Supplier") } } }) } },
    post: { tags: ["Suppliers"], summary: "Add a supplier (Accountant)", requestBody: body({ type: "object", required: ["name"], properties: { name: { type: "string" }, contactName: { type: "string" }, phone: { type: "string" }, gstin: { type: "string" }, location: { type: "string" }, creditLimit: { type: "number" }, openingBalance: { type: "number" } } }), responses: { 201: created("Created", { type: "object", properties: { supplier: ref("Supplier") } }), ...responses400_401_403_404 } },
  },
  "/suppliers/{id}": {
    get: { tags: ["Suppliers"], summary: "Supplier detail with merged purchase/payment ledger", parameters: [idParam()], responses: { 200: ok("Detail", { type: "object", properties: { supplier: ref("Supplier"), ledger: { type: "array", items: { type: "object" } } } }), 404: errorResponse } },
    patch: { tags: ["Suppliers"], summary: "Update a supplier (Accountant)", parameters: [idParam()], requestBody: body({ type: "object" }), responses: { 200: ok("Updated", { type: "object", properties: { supplier: ref("Supplier") } }), ...responses400_401_403_404 } },
  },
  "/suppliers/{id}/status": { post: { tags: ["Suppliers"], summary: "Activate or block a supplier (Accountant)", parameters: [idParam()], requestBody: body({ type: "object", required: ["status"], properties: { status: { type: "string", enum: ["active", "blocked"] } } }), responses: { 200: ok("Updated", { type: "object", properties: { supplier: ref("Supplier") } }), ...responses400_401_403_404 } } },

  // ---- Raw materials ----
  "/raw-materials": {
    get: { tags: ["Raw Materials"], summary: "List raw materials", responses: { 200: ok("Raw materials", { type: "object", properties: { materials: { type: "array", items: ref("RawMaterial") } } }) } },
    post: { tags: ["Raw Materials"], summary: "Add a raw material (Production/Warehouse Staff)", requestBody: body({ type: "object", required: ["name", "unit"], properties: { name: { type: "string" }, category: { type: "string" }, unit: { type: "string" }, reorderLevel: { type: "number" }, openingStock: { type: "number" }, cost: { type: "number" } } }), responses: { 201: created("Created", { type: "object", properties: { material: ref("RawMaterial") } }), ...responses400_401_403_404 } },
  },
  "/raw-materials/{id}": { patch: { tags: ["Raw Materials"], summary: "Update a raw material's non-stock fields", parameters: [idParam()], requestBody: body({ type: "object" }), responses: { 200: ok("Updated", { type: "object", properties: { material: ref("RawMaterial") } }), ...responses400_401_403_404 } } },
  "/raw-materials/{id}/ledger": { get: { tags: ["Raw Materials"], summary: "Stock movement history", parameters: [idParam()], responses: { 200: ok("Entries", { type: "object", properties: { entries: { type: "array", items: ref("StockLedgerEntry") } } }), 404: errorResponse } } },
  "/raw-materials/{id}/adjustments": { post: { tags: ["Raw Materials"], summary: "Adjust stock (wastage, spoilage, count correction)", parameters: [idParam()], requestBody: body({ type: "object", required: ["qty", "reason"], properties: { qty: { type: "number", description: "Signed: negative reduces stock" }, reason: { type: "string" }, date: { type: "string" } } }), responses: { 200: ok("Updated", { type: "object", properties: { material: ref("RawMaterial") } }), ...responses400_401_403_404 } } },
  "/raw-materials/{id}/issue": { post: { tags: ["Raw Materials"], summary: "Issue stock to production", parameters: [idParam()], requestBody: body({ type: "object", required: ["qty"], properties: { qty: { type: "number" }, refType: { type: "string" }, refId: { type: "string" } } }), responses: { 200: ok("Updated", { type: "object", properties: { material: ref("RawMaterial") } }), ...responses400_401_403_404 } } },

  // ---- Purchases & supplier payments ----
  "/purchases": {
    get: { tags: ["Purchases"], summary: "List purchases", parameters: [{ name: "supplier", in: "query", schema: { type: "string" } }, { name: "from", in: "query", schema: { type: "string" } }, { name: "to", in: "query", schema: { type: "string" } }], responses: { 200: ok("Purchases", { type: "object", properties: { purchases: { type: "array", items: ref("Purchase") } } }) } },
    post: {
      tags: ["Purchases"], summary: "Record a multi-line purchase (Accountant) — increases raw stock and supplier balance",
      requestBody: body({ type: "object", required: ["supplierId", "date", "lines"], properties: { supplierId: { type: "string" }, invoiceNumber: { type: "string" }, date: { type: "string" }, lines: { type: "array", items: { type: "object", required: ["materialId", "qty", "rate"], properties: { materialId: { type: "string" }, qty: { type: "number" }, rate: { type: "number" } } } } } }),
      responses: { 201: created("Created", { type: "object", properties: { purchase: ref("Purchase") } }), ...responses400_401_403_404 },
    },
  },
  "/purchases/{id}": { get: { tags: ["Purchases"], summary: "Purchase detail", parameters: [idParam()], responses: { 200: ok("Detail", { type: "object", properties: { purchase: ref("Purchase") } }), 404: errorResponse } } },
  "/supplier-payments": {
    get: { tags: ["Purchases"], summary: "List supplier payments", parameters: [{ name: "supplier", in: "query", schema: { type: "string" } }], responses: { 200: ok("Payments", { type: "object", properties: { payments: { type: "array", items: ref("SupplierPayment") } } }) } },
    post: { tags: ["Purchases"], summary: "Record a supplier payment (Accountant)", requestBody: body({ type: "object", required: ["supplierId", "amount", "method", "date"], properties: { supplierId: { type: "string" }, amount: { type: "number" }, method: { type: "string", enum: ["Cash", "UPI", "Bank transfer"] }, date: { type: "string" }, reference: { type: "string" } } }), responses: { 201: created("Created", { type: "object", properties: { payment: ref("SupplierPayment") } }), ...responses400_401_403_404 } },
  },

  // ---- BOM & batches ----
  "/boms/{productId}": {
    get: { tags: ["Manufacturing"], summary: "Get a product's bill of materials", parameters: [idParam("productId")], responses: { 200: ok("BOM", { type: "object", properties: { bom: ref("Bom") } }) } },
    put: { tags: ["Manufacturing"], summary: "Replace a product's bill of materials (Production Staff)", parameters: [idParam("productId")], requestBody: body({ type: "object", required: ["productName", "lines"], properties: { productName: { type: "string" }, lines: { type: "array", items: { type: "object", properties: { materialId: { type: "string" }, qtyPerUnit: { type: "number" } } } } } }), responses: { 200: ok("Saved", { type: "object", properties: { bom: ref("Bom") } }), ...responses400_401_403_404 } },
  },
  "/batches": {
    get: { tags: ["Manufacturing"], summary: "List production batches", responses: { 200: ok("Batches", { type: "object", properties: { batches: { type: "array", items: ref("Batch") } } }) } },
    post: { tags: ["Manufacturing"], summary: "Plan a production batch (Production Staff)", requestBody: body({ type: "object", required: ["productId", "productName", "plannedQty", "date"], properties: { productId: { type: "string" }, productName: { type: "string" }, plannedQty: { type: "number" }, date: { type: "string" } } }), responses: { 201: created("Created", { type: "object", properties: { batch: ref("Batch"), suggestedLines: { type: "array" } } }), ...responses400_401_403_404 } },
  },
  "/batches/{id}": { get: { tags: ["Manufacturing"], summary: "Batch detail with BOM-suggested lines", parameters: [idParam()], responses: { 200: ok("Detail", { type: "object", properties: { batch: ref("Batch"), suggestedLines: { type: "array" } } }), 404: errorResponse } } },
  "/batches/{id}/issue": { post: { tags: ["Manufacturing"], summary: "Issue raw materials to a planned batch", parameters: [idParam()], requestBody: body({ type: "object", required: ["lines"], properties: { lines: { type: "array", items: { type: "object", properties: { materialId: { type: "string" }, qty: { type: "number" } } } } } }), responses: { 200: ok("Updated", { type: "object", properties: { batch: ref("Batch") } }), ...responses400_401_403_404 } } },
  "/batches/{id}/complete": { post: { tags: ["Manufacturing"], summary: "Complete a batch: record sellable output and any reject/wastage", parameters: [idParam()], requestBody: body({ type: "object", required: ["actualOutput"], properties: { actualOutput: { type: "number" }, rejectedQty: { type: "number" }, rejectReason: { type: "string" } } }), responses: { 200: ok("Updated", { type: "object", properties: { batch: ref("Batch") } }), ...responses400_401_403_404 } } },

  // ---- Products ----
  "/products": {
    get: { tags: ["Products"], summary: "List products", responses: { 200: ok("Products", { type: "object", properties: { products: { type: "array", items: ref("Product") } } }) } },
    post: { tags: ["Products"], summary: "Add a product (Production/Warehouse Staff)", requestBody: body({ type: "object", required: ["name", "size", "price"], properties: { name: { type: "string" }, size: { type: "string" }, sku: { type: "string" }, price: { type: "number" }, cost: { type: "number" }, reorderLevel: { type: "number" }, openingStock: { type: "number" } } }), responses: { 201: created("Created", { type: "object", properties: { product: ref("Product") } }), ...responses400_401_403_404 } },
  },
  "/products/{id}": { patch: { tags: ["Products"], summary: "Update a product", parameters: [idParam()], requestBody: body({ type: "object" }), responses: { 200: ok("Updated", { type: "object", properties: { product: ref("Product") } }), ...responses400_401_403_404 } } },
  "/products/{id}/ledger": { get: { tags: ["Products"], summary: "Stock movement history", parameters: [idParam()], responses: { 200: ok("Entries", { type: "object", properties: { entries: { type: "array", items: ref("StockLedgerEntry") } } }), 404: errorResponse } } },
  "/products/{id}/adjustments": { post: { tags: ["Products"], summary: "Adjust finished-goods stock", parameters: [idParam()], requestBody: body({ type: "object", required: ["qty", "reason"], properties: { qty: { type: "number" }, reason: { type: "string" }, date: { type: "string" } } }), responses: { 200: ok("Updated", { type: "object", properties: { product: ref("Product") } }), ...responses400_401_403_404 } } },
  "/products/{id}/output": { post: { tags: ["Products"], summary: "Record finished-goods output from a completed batch", parameters: [idParam()], requestBody: body({ type: "object", required: ["qty"], properties: { qty: { type: "number" }, refType: { type: "string" }, refId: { type: "string" } } }), responses: { 200: ok("Updated", { type: "object", properties: { product: ref("Product") } }), ...responses400_401_403_404 } } },

  // ---- Shops ----
  "/shops": {
    get: { tags: ["Shops"], summary: "List shops", parameters: [{ name: "q", in: "query", schema: { type: "string" } }, { name: "status", in: "query", schema: { type: "string" } }, { name: "driver", in: "query", schema: { type: "string" } }], responses: { 200: ok("Shops", { type: "object", properties: { shops: { type: "array", items: ref("Shop") } } }) } },
    post: { tags: ["Shops"], summary: "Add a shop (Accountant)", requestBody: body({ type: "object", required: ["name"], properties: { name: { type: "string" }, contactName: { type: "string" }, phone: { type: "string" }, location: { type: "string" }, driverName: { type: "string" }, creditLimit: { type: "number" }, creditDays: { type: "number" }, openingBalance: { type: "number" } } }), responses: { 201: created("Created", { type: "object", properties: { shop: ref("Shop") } }), ...responses400_401_403_404 } },
  },
  "/shops/{id}": {
    get: { tags: ["Shops"], summary: "Shop detail with merged invoice/collection/return ledger", parameters: [idParam()], responses: { 200: ok("Detail", { type: "object", properties: { shop: ref("Shop"), ledger: { type: "array", items: { type: "object" } } } }), 404: errorResponse } },
    patch: { tags: ["Shops"], summary: "Update a shop (Accountant)", parameters: [idParam()], requestBody: body({ type: "object" }), responses: { 200: ok("Updated", { type: "object", properties: { shop: ref("Shop") } }), ...responses400_401_403_404 } },
  },
  "/shops/{id}/status": { post: { tags: ["Shops"], summary: "Activate or block a shop (Accountant)", parameters: [idParam()], requestBody: body({ type: "object", required: ["status"], properties: { status: { type: "string", enum: ["active", "blocked"] } } }), responses: { 200: ok("Updated", { type: "object", properties: { shop: ref("Shop") } }), ...responses400_401_403_404 } } },

  // ---- Shop orders ----
  "/orders": {
    get: { tags: ["Shop Orders"], summary: "List shop orders", parameters: [{ name: "status", in: "query", schema: { type: "string" } }, { name: "shop", in: "query", schema: { type: "string" } }, { name: "driver", in: "query", schema: { type: "string" } }], responses: { 200: ok("Orders", { type: "object", properties: { orders: { type: "array", items: ref("Order") } } }) } },
    post: { tags: ["Shop Orders"], summary: "Book a multi-line order (Warehouse Staff) — rejected if it would exceed the shop's credit limit", requestBody: body({ type: "object", required: ["shopId", "date", "lines"], properties: { shopId: { type: "string" }, date: { type: "string" }, lines: { type: "array", items: { type: "object", properties: { productId: { type: "string" }, qty: { type: "number" } } } } } }), responses: { 201: created("Created", { type: "object", properties: { order: ref("Order") } }), ...responses400_401_403_404 } },
  },
  "/orders/{id}": { get: { tags: ["Shop Orders"], summary: "Order detail", parameters: [idParam()], responses: { 200: ok("Detail", { type: "object", properties: { order: ref("Order") } }), 404: errorResponse } } },
  "/orders/{id}/prepare": { post: { tags: ["Shop Orders"], summary: "Mark an order prepared for loading", parameters: [idParam()], responses: { 200: ok("Updated", { type: "object", properties: { order: ref("Order") } }), ...responses400_401_403_404 } } },
  "/orders/{id}/cancel": { post: { tags: ["Shop Orders"], summary: "Cancel a booked or prepared order", parameters: [idParam()], responses: { 200: ok("Updated", { type: "object", properties: { order: ref("Order") } }), ...responses400_401_403_404 } } },
  "/orders/load": { post: { tags: ["Shop Orders"], summary: "Load every prepared order for a driver onto their van", requestBody: body({ type: "object", required: ["driverName"], properties: { driverName: { type: "string" } } }), responses: { 200: ok("Loaded", { type: "object", properties: { loaded: { type: "number" } } }), ...responses400_401_403_404 } } },
  "/orders/{id}/deliver": { post: { tags: ["Shop Orders"], summary: "Confirm delivery and generate the invoice for actual quantities delivered", parameters: [idParam()], requestBody: body({ type: "object", required: ["lines"], properties: { lines: { type: "array", items: { type: "object", properties: { productId: { type: "string" }, actualQty: { type: "number" } } } }, date: { type: "string" } } }), responses: { 200: ok("Delivered", { type: "object", properties: { order: ref("Order"), invoice: ref("Invoice") } }), ...responses400_401_403_404 } } },

  // ---- Van stock ----
  "/van-stock": { get: { tags: ["Van Stock"], summary: "List current van stock, optionally by driver", parameters: [{ name: "driver", in: "query", schema: { type: "string" } }], responses: { 200: ok("Van stock", { type: "object", properties: { vanStock: { type: "array", items: ref("VanStockEntry") } } }) } } },
  "/van-stock/return": { post: { tags: ["Van Stock"], summary: "Return unsold van stock to the godown", requestBody: body({ type: "object", required: ["driverName", "productId", "qty"], properties: { driverName: { type: "string" }, productId: { type: "string" }, qty: { type: "number" }, date: { type: "string" } } }), responses: { 200: ok("Updated", { type: "object", properties: { vanStock: ref("VanStockEntry") } }), ...responses400_401_403_404 } } },

  // ---- Returns / Invoices / Collections / Settlements / Audit ----
  "/returns": {
    get: { tags: ["Returns"], summary: "List product returns", parameters: [{ name: "shop", in: "query", schema: { type: "string" } }], responses: { 200: ok("Returns", { type: "object", properties: { returns: { type: "array", items: ref("Return") } } }) } },
    post: { tags: ["Returns"], summary: "Record a return — sellable stock goes back to the godown, damaged stock is written off", requestBody: body({ type: "object", required: ["shopId", "productId", "qty", "condition"], properties: { shopId: { type: "string" }, productId: { type: "string" }, qty: { type: "number" }, condition: { type: "string", enum: ["Sellable", "Damaged"] }, date: { type: "string" } } }), responses: { 201: created("Created", { type: "object", properties: { return: ref("Return") } }), ...responses400_401_403_404 } },
  },
  "/invoices": { get: { tags: ["Invoices"], summary: "List invoices", parameters: [{ name: "shop", in: "query", schema: { type: "string" } }, { name: "from", in: "query", schema: { type: "string" } }, { name: "to", in: "query", schema: { type: "string" } }], responses: { 200: ok("Invoices", { type: "object", properties: { invoices: { type: "array", items: ref("Invoice") } } }) } } },
  "/invoices/{id}": { get: { tags: ["Invoices"], summary: "Invoice detail", parameters: [idParam()], responses: { 200: ok("Detail", { type: "object", properties: { invoice: ref("Invoice") } }), 404: errorResponse } } },
  "/collections": {
    get: { tags: ["Collections"], summary: "List payment collections", parameters: [{ name: "shop", in: "query", schema: { type: "string" } }], responses: { 200: ok("Collections", { type: "object", properties: { collections: { type: "array", items: ref("Collection") } } }) } },
    post: { tags: ["Collections"], summary: "Record a payment collection (Accountant)", requestBody: body({ type: "object", required: ["shopId", "amount", "method", "date"], properties: { shopId: { type: "string" }, amount: { type: "number" }, method: { type: "string", enum: ["Cash", "UPI", "Bank transfer"] }, date: { type: "string" }, reference: { type: "string" } } }), responses: { 201: created("Created", { type: "object", properties: { collection: ref("Collection") } }), ...responses400_401_403_404 } },
  },
  "/driver-settlements": {
    get: { tags: ["Driver Settlements"], summary: "List driver settlements", responses: { 200: ok("Settlements", { type: "object", properties: { settlements: { type: "array", items: ref("DriverSettlement") } } }) } },
    post: { tags: ["Driver Settlements"], summary: "Submit a settlement (Accountant) — reconciles the driver's unsettled collections", requestBody: body({ type: "object", required: ["driverName", "date", "cashHandedOver", "digitalReceipts"], properties: { driverName: { type: "string" }, date: { type: "string" }, closingStock: { type: "number" }, cashHandedOver: { type: "number" }, digitalReceipts: { type: "number" } } }), responses: { 201: created("Created", { type: "object", properties: { settlement: ref("DriverSettlement") } }), ...responses400_401_403_404 } },
  },
  "/driver-settlements/{id}/approve": { post: { tags: ["Driver Settlements"], summary: "Approve a settlement — locks in the collections it covers", parameters: [idParam()], responses: { 200: ok("Updated", { type: "object", properties: { settlement: ref("DriverSettlement") } }), ...responses400_401_403_404 } } },
  "/driver-settlements/{id}/reject": { post: { tags: ["Driver Settlements"], summary: "Reject a settlement — its collections remain unsettled", parameters: [idParam()], responses: { 200: ok("Updated", { type: "object", properties: { settlement: ref("DriverSettlement") } }), ...responses400_401_403_404 } } },
  "/audit-log": {
    get: {
      tags: ["Audit Log"],
      summary: "Recent audit trail across every module (admin only)",
      parameters: [{ name: "entity", in: "query", schema: { type: "string" } }, { name: "entityId", in: "query", schema: { type: "string" } }],
      responses: { 200: ok("Entries", { type: "object", properties: { entries: { type: "array", items: ref("AuditLogEntry") } } }), 403: errorResponse },
    },
  },

  // ---- Drivers (admin-managed accounts) ----
  "/drivers": {
    get: { tags: ["Drivers"], summary: "List drivers", responses: { 200: ok("Drivers", { type: "object", properties: { drivers: { type: "array", items: ref("Driver") } } }) } },
    post: { tags: ["Drivers"], summary: "Add a driver account (Warehouse Staff) — sets their app sign-in phone + PIN", requestBody: body({ type: "object", required: ["name", "phone", "pin"], properties: { name: { type: "string" }, phone: { type: "string" }, pin: { type: "string", description: "4-8 digits" }, vehicle: { type: "string" }, route: { type: "string" }, licenseNumber: { type: "string" } } }), responses: { 201: created("Created", { type: "object", properties: { driver: ref("Driver") } }), ...responses400_401_403_404 } },
  },
  "/drivers/{id}": { patch: { tags: ["Drivers"], summary: "Update a driver's profile or status", parameters: [idParam()], requestBody: body({ type: "object" }), responses: { 200: ok("Updated", { type: "object", properties: { driver: ref("Driver") } }), ...responses400_401_403_404 } } },
  "/drivers/{id}/reset-pin": { post: { tags: ["Drivers"], summary: "Reset a driver's app sign-in PIN", parameters: [idParam()], requestBody: body({ type: "object", required: ["pin"], properties: { pin: { type: "string" } } }), responses: { 200: ok("Updated", { type: "object", properties: { driver: ref("Driver") } }), ...responses400_401_403_404 } } },

  // ---- Driver app (driver-authenticated, self-scoped) ----
  "/driver-app/me": { get: { tags: ["Driver App"], summary: "My profile", security: [{ driverCookieAuth: [] }], responses: { 200: ok("Driver", { type: "object", properties: { driver: ref("Driver") } }), 401: errorResponse } } },
  "/driver-app/change-pin": { post: { tags: ["Driver App"], summary: "Change my own sign-in PIN", security: [{ driverCookieAuth: [] }], requestBody: body({ type: "object", required: ["currentPin", "newPin"], properties: { currentPin: { type: "string" }, newPin: { type: "string" } } }), responses: { 204: { description: "PIN changed" }, ...responses400_401_403_404 } } },
  "/driver-app/shops": { get: { tags: ["Driver App"], summary: "Active shops on my route, with balance", security: [{ driverCookieAuth: [] }], responses: { 200: ok("Shops", { type: "object", properties: { shops: { type: "array", items: ref("Shop") } } }), 401: errorResponse } } },
  "/driver-app/products": { get: { tags: ["Driver App"], summary: "Active product catalogue (for booking orders/returns)", security: [{ driverCookieAuth: [] }], responses: { 200: ok("Products", { type: "object", properties: { products: { type: "array", items: ref("Product") } } }), 401: errorResponse } } },
  "/driver-app/orders": {
    get: { tags: ["Driver App"], summary: "My assigned orders", security: [{ driverCookieAuth: [] }], parameters: [{ name: "status", in: "query", schema: { type: "string" } }], responses: { 200: ok("Orders", { type: "object", properties: { orders: { type: "array", items: ref("Order") } } }), 401: errorResponse } },
    post: { tags: ["Driver App"], summary: "Book a new order for a shop on my route", security: [{ driverCookieAuth: [] }], requestBody: body({ type: "object", required: ["shopId", "date", "lines"], properties: { shopId: { type: "string" }, date: { type: "string" }, lines: { type: "array", items: { type: "object", properties: { productId: { type: "string" }, qty: { type: "number" } } } } } }), responses: { 201: created("Created", { type: "object", properties: { order: ref("Order") } }), ...responses400_401_403_404 } },
  },
  "/driver-app/orders/{id}": { get: { tags: ["Driver App"], summary: "Detail of one of my own orders", security: [{ driverCookieAuth: [] }], parameters: [idParam()], responses: { 200: ok("Order", { type: "object", properties: { order: ref("Order") } }), ...responses400_401_403_404 } } },
  "/driver-app/orders/{id}/deliver": { post: { tags: ["Driver App"], summary: "Confirm delivery of my own order", security: [{ driverCookieAuth: [] }], parameters: [idParam()], requestBody: body({ type: "object", required: ["lines"], properties: { lines: { type: "array", items: { type: "object", properties: { productId: { type: "string" }, actualQty: { type: "number" } } } }, date: { type: "string" } } }), responses: { 200: ok("Delivered", { type: "object", properties: { order: ref("Order"), invoice: ref("Invoice") } }), ...responses400_401_403_404 } } },
  "/driver-app/van-stock": { get: { tags: ["Driver App"], summary: "My current van stock", security: [{ driverCookieAuth: [] }], responses: { 200: ok("Van stock", { type: "object", properties: { vanStock: { type: "array", items: ref("VanStockEntry") } } }), 401: errorResponse } } },
  "/driver-app/van-stock/return": { post: { tags: ["Driver App"], summary: "Return my unsold van stock to the godown", security: [{ driverCookieAuth: [] }], requestBody: body({ type: "object", required: ["productId", "qty"], properties: { productId: { type: "string" }, qty: { type: "number" }, date: { type: "string" } } }), responses: { 200: ok("Updated", { type: "object", properties: { vanStock: ref("VanStockEntry") } }), ...responses400_401_403_404 } } },
  "/driver-app/collections": {
    get: { tags: ["Driver App"], summary: "My collection history", security: [{ driverCookieAuth: [] }], responses: { 200: ok("Collections", { type: "object", properties: { collections: { type: "array", items: ref("Collection") } } }), 401: errorResponse } },
    post: { tags: ["Driver App"], summary: "Record a payment I collected from a shop on my route", security: [{ driverCookieAuth: [] }], requestBody: body({ type: "object", required: ["shopId", "amount", "method", "date"], properties: { shopId: { type: "string" }, amount: { type: "number" }, method: { type: "string", enum: ["Cash", "UPI", "Bank transfer"] }, date: { type: "string" }, reference: { type: "string" } } }), responses: { 201: created("Created", { type: "object", properties: { collection: ref("Collection") } }), ...responses400_401_403_404 } },
  },
  "/driver-app/returns": {
    get: { tags: ["Driver App"], summary: "My return history", security: [{ driverCookieAuth: [] }], responses: { 200: ok("Returns", { type: "object", properties: { returns: { type: "array", items: ref("Return") } } }), 401: errorResponse } },
    post: { tags: ["Driver App"], summary: "Record a product return from a shop on my route", security: [{ driverCookieAuth: [] }], requestBody: body({ type: "object", required: ["shopId", "productId", "qty", "condition"], properties: { shopId: { type: "string" }, productId: { type: "string" }, qty: { type: "number" }, condition: { type: "string", enum: ["Sellable", "Damaged"] }, date: { type: "string" } } }), responses: { 201: created("Created", { type: "object", properties: { return: ref("Return") } }), ...responses400_401_403_404 } },
  },
  "/driver-app/settlements": {
    get: { tags: ["Driver App"], summary: "My settlement history", security: [{ driverCookieAuth: [] }], responses: { 200: ok("Settlements", { type: "object", properties: { settlements: { type: "array", items: ref("DriverSettlement") } } }), 401: errorResponse } },
    post: { tags: ["Driver App"], summary: "Submit my own end-of-day settlement", security: [{ driverCookieAuth: [] }], requestBody: body({ type: "object", required: ["date", "cashHandedOver", "digitalReceipts"], properties: { date: { type: "string" }, closingStock: { type: "number" }, cashHandedOver: { type: "number" }, digitalReceipts: { type: "number" } } }), responses: { 201: created("Created", { type: "object", properties: { settlement: ref("DriverSettlement") } }), ...responses400_401_403_404 } },
  },

  // ---- Legacy shared-workspace blob (modules not yet migrated to their own collections) ----
  "/erp": {
    get: { tags: ["Legacy Workspace"], summary: "Read the shared blob (drivers/settlements/expenses/users preview and any not-yet-migrated modules)", responses: { 200: ok("Workspace", { type: "object", properties: { version: { type: "number" }, data: { type: "object" } } }) } },
    put: { tags: ["Legacy Workspace"], summary: "Replace the shared blob, optimistic-locked on version", requestBody: body({ type: "object", required: ["version", "data"], properties: { version: { type: "number" }, data: { type: "object" } } }), responses: { 200: ok("Saved", { type: "object", properties: { version: { type: "number" }, data: { type: "object" } } }), 409: errorResponse } },
  },
  "/erp/reset": { post: { tags: ["Legacy Workspace"], summary: "Reset the blob to demo data (admin only, non-production)", responses: { 200: ok("Reset", { type: "object" }), 404: errorResponse } } },

  "/dashboard": { get: { tags: ["Dashboard"], summary: "Sign-in account counts", responses: { 200: ok("Counts", { type: "object", properties: { totalUsers: { type: "number" }, activeUsers: { type: "number" }, admins: { type: "number" } } }) } } },
};

export const openapiSpec = {
  openapi: "3.0.3",
  info: {
    title: "KN Chips ERP API",
    version: "1.0.0",
    description:
      "Procurement, manufacturing, distribution and finance for KN Chips. Most endpoints require a staff session " +
      "(`Auth` tag, cookie `kn_chip_session`) from `/auth/login`; everything under `Driver App` instead requires a " +
      "driver session (cookie `kn_chip_driver_session`) from `/driver-auth/login` and is scoped to that driver's own " +
      "orders, van stock, collections, returns and settlements.",
  },
  servers: [{ url: "/api" }],
  tags: [
    { name: "Auth" }, { name: "Users" }, { name: "Dashboard" },
    { name: "Suppliers" }, { name: "Raw Materials" }, { name: "Purchases" },
    { name: "Manufacturing" }, { name: "Products" },
    { name: "Shops" }, { name: "Shop Orders" }, { name: "Van Stock" }, { name: "Returns" },
    { name: "Invoices" }, { name: "Collections" }, { name: "Driver Settlements" },
    { name: "Drivers" }, { name: "Driver App" }, { name: "Audit Log" }, { name: "Legacy Workspace" },
  ],
  components: {
    securitySchemes: {
      cookieAuth: { type: "apiKey", in: "cookie", name: "kn_chip_session", description: "Staff/admin session, set by POST /auth/login" },
      driverCookieAuth: { type: "apiKey", in: "cookie", name: "kn_chip_driver_session", description: "Driver session, set by POST /driver-auth/login" },
    },
    schemas,
  },
  security: [{ cookieAuth: [] }],
  paths,
};
