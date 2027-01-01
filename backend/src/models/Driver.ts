import { model, Schema, type HydratedDocument, type InferSchemaType } from "mongoose";

export const DRIVER_STATUSES = ["active", "inactive"] as const;
export type DriverStatus = (typeof DRIVER_STATUSES)[number];

const driverSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true },
    vehicle: { type: String, trim: true },
    route: { type: String, trim: true },
    licenseNumber: { type: String, trim: true },
    pinHash: { type: String, required: true, select: false },
    status: { type: String, enum: DRIVER_STATUSES, default: "active", required: true },
  },
  { timestamps: true },
);

export type DriverDoc = HydratedDocument<InferSchemaType<typeof driverSchema>>;
export const Driver = model("Driver", driverSchema);

export function toPublicDriver(driver: DriverDoc) {
  return {
    id: String(driver._id),
    name: driver.name,
    phone: driver.phone,
    vehicle: driver.vehicle,
    route: driver.route,
    licenseNumber: driver.licenseNumber,
    status: driver.status,
    createdAt: driver.createdAt,
  };
}
