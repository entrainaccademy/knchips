import mongoose, { Schema } from "mongoose";

const auditLogSchema = new Schema(
  {
    entity: { type: String, required: true },
    entityId: { type: String, required: true },
    action: { type: String, required: true },
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    before: { type: Schema.Types.Mixed },
    after: { type: Schema.Types.Mixed },
    at: { type: Date, required: true, default: Date.now },
  },
  { timestamps: false },
);
auditLogSchema.index({ entity: 1, entityId: 1, at: -1 });

export const AuditLog = mongoose.model("AuditLog", auditLogSchema);
