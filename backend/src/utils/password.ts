import bcrypt from "bcryptjs";
import { z } from "zod";

// bcrypt ignores everything after 72 bytes, so reject longer passwords.
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .refine((value) => Buffer.byteLength(value) <= 72, "Password is too long");

// Drivers sign in from a phone with a short numeric PIN rather than a full password.
export const pinSchema = z
  .string()
  .trim()
  .regex(/^\d{4,8}$/, "PIN must be 4 to 8 digits");

export const hashPassword = (password: string) => bcrypt.hash(password, 12);

const dummyHash = bcrypt.hashSync("no-such-user", 12);

/** Does the same work when the user is missing, so timing doesn't reveal which emails exist. */
export async function verifyPassword(password: string, hash: string | undefined) {
  const matches = await bcrypt.compare(password, hash ?? dummyHash);
  return hash !== undefined && matches;
}
