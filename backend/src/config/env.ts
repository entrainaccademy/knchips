import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(32, "must be at least 32 characters"),
  SESSION_DAYS: z.coerce.number().positive().default(7),
  TRUST_PROXY: z.string().default("loopback"),
  ERP_SEED_DEMO: z.enum(["true", "false"]).default("false"),
  // Set once the driver app has a real domain and calls this API cross-origin (not through a
  // same-origin rewrite proxy). Comma-separated exact origins, e.g. https://driver.example.com.
  // Leave unset while no such app exists yet — nothing below activates without it.
  DRIVER_APP_ORIGINS: z.string().optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Invalid environment. Check backend/.env\n${z.prettifyError(parsed.error)}`);
}

export const env = parsed.data;
