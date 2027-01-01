import { AuditLog } from "../models/auditLog.js";

/** Anyone whose actions get audited: a staff User or a Driver. Only _id and name are needed. */
export type Actor = { _id: unknown; name: string };

export async function writeAudit(
  entity: string,
  entityId: string,
  action: string,
  user: Actor,
  before: unknown,
  after: unknown,
) {
  await AuditLog.create({
    entity,
    entityId,
    action,
    userId: String(user._id),
    userName: user.name,
    before,
    after,
  });
}
