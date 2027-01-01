import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(32, "must be at least 32 characters"),
  SESSION_DAYS: z.coerce.number().positive().default(7),
  TRUST_PROXY: z.string().default("loopback"),
  ERP_SEED_DEMO: z.enum(["true", "false"]).default("false"),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Invalid environment. Check backend/.env\n${z.prettifyError(parsed.error)}`);
}

export const env = parsed.data;
