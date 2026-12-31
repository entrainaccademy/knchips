import mongoose from "mongoose";
import { z } from "zod";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { hashPassword, passwordSchema } from "../utils/password.js";

const parsed = z
  .object({
    ADMIN_NAME: z.string().trim().min(1).default("Admin"),
    ADMIN_EMAIL: z.string().trim().toLowerCase().pipe(z.email()),
    ADMIN_PASSWORD: passwordSchema,
  })
  .safeParse(process.env);

if (!parsed.success) {
  console.error(`Set the ADMIN_ values in backend/.env first\n${z.prettifyError(parsed.error)}`);
  process.exit(1);
}

const { ADMIN_NAME: name, ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = parsed.data;

await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 });
try {
  if (await User.exists({ email })) {
    console.log(`${email} already exists; nothing changed`);
  } else {
    await User.create({ name, email, role: "admin", passwordHash: await hashPassword(password) });
    console.log(`Created admin ${email}`);
  }
} finally {
  await mongoose.disconnect();
}
