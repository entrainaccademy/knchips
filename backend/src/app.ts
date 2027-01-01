import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type RequestHandler } from "express";
import helmet from "helmet";
import mongoose from "mongoose";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env.js";
import { openapiSpec } from "./docs/openapi.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import { authRoutes } from "./routes/auth.js";
import { driverAuthRoutes } from "./routes/driverAuth.js";
import { dashboardRoutes } from "./routes/dashboard.js";
import { userRoutes } from "./routes/users.js";
import { erpRoutes } from "./erp/routes.js";
import { driversRoutes } from "./erp/drivers.routes.js";
import { driverAppRoutes } from "./erp/driverApp.routes.js";
import { suppliersRoutes } from "./erp/suppliers.routes.js";
import { rawMaterialsRoutes } from "./erp/rawMaterials.routes.js";
import { purchasesRoutes } from "./erp/purchases.routes.js";
import { supplierPaymentsRoutes } from "./erp/supplierPayments.routes.js";
import { bomsRoutes } from "./erp/boms.routes.js";
import { batchesRoutes } from "./erp/batches.routes.js";
import { productsRoutes } from "./erp/products.routes.js";
import { shopsRoutes } from "./erp/shops.routes.js";
import { ordersRoutes } from "./erp/orders.routes.js";
import { vanStockRoutes } from "./erp/vanStock.routes.js";
import { returnsRoutes } from "./erp/returns.routes.js";
import { invoicesRoutes } from "./erp/invoices.routes.js";
import { collectionsRoutes } from "./erp/collections.routes.js";
import { driverSettlementsRoutes } from "./erp/driverSettlements.routes.js";
import { auditLogRoutes } from "./erp/auditLog.routes.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", env.TRUST_PROXY);
  app.use(helmet());
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.get("/api/health", (_req, res) => {
    const connected = mongoose.connection.readyState === 1;
    res.status(connected ? 200 : 503).json({ status: connected ? "ok" : "database unavailable" });
  });
  app.get("/api/openapi.json", (_req, res) => res.json(openapiSpec));
  // Swagger UI's page needs an inline script to boot; relax CSP for just this path rather than weakening it globally.
  const swaggerCsp: RequestHandler = (_req, res, next) => {
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:;",
    );
    next();
  };
  app.use("/api/docs", swaggerCsp, swaggerUi.serve, swaggerUi.setup(openapiSpec));
  app.use("/api", (_req, res, next) => {
    if (mongoose.connection.readyState !== 1) {
      res.status(503).json({ error: "Database unavailable. Check the MongoDB connection." });
      return;
    }
    next();
  });
  app.use("/api/auth", authRoutes());
  // The driver app isn't built yet. Once it has a real domain, set DRIVER_APP_ORIGINS (comma-
  // separated, exact origins) and these two route groups alone become reachable cross-origin,
  // with credentials so the driver session cookie still works. Everything else stays same-origin
  // only — the staff app never needs this, it always goes through its own rewrite proxy.
  const driverAppOrigins = env.DRIVER_APP_ORIGINS?.split(",").map((o) => o.trim()).filter(Boolean) ?? [];
  if (driverAppOrigins.length > 0) {
    const driverCors = cors({ origin: driverAppOrigins, credentials: true });
    app.use("/api/driver-auth", driverCors);
    app.use("/api/driver-app", driverCors);
  }
  app.use("/api/driver-auth", driverAuthRoutes());
  app.use("/api/dashboard", dashboardRoutes());
  app.use("/api/users", userRoutes());
  app.use("/api/erp", erpRoutes());
  app.use("/api/drivers", driversRoutes());
  app.use("/api/driver-app", driverAppRoutes());
  app.use("/api/suppliers", suppliersRoutes());
  app.use("/api/raw-materials", rawMaterialsRoutes());
  app.use("/api/purchases", purchasesRoutes());
  app.use("/api/supplier-payments", supplierPaymentsRoutes());
  app.use("/api/boms", bomsRoutes());
  app.use("/api/batches", batchesRoutes());
  app.use("/api/products", productsRoutes());
  app.use("/api/shops", shopsRoutes());
  app.use("/api/orders", ordersRoutes());
  app.use("/api/van-stock", vanStockRoutes());
  app.use("/api/returns", returnsRoutes());
  app.use("/api/invoices", invoicesRoutes());
  app.use("/api/collections", collectionsRoutes());
  app.use("/api/driver-settlements", driverSettlementsRoutes());
  app.use("/api/audit-log", auditLogRoutes());

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
