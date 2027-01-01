import { HttpError } from "../../middleware/errors.js";
import { Order } from "../models/order.js";
import { Invoice } from "../models/invoice.js";
import { VanStock } from "../models/vanStock.js";

const today = () => new Date().toISOString().slice(0, 10);

/** Shared by the staff delivery endpoint and the driver app's own delivery confirmation. */
export async function deliverOrder(orderId: string, lines: Array<{ productId: string; actualQty: number }>, date?: string) {
  const order = await Order.findById(orderId);
  if (!order) throw new HttpError(404, "Order not found");
  if (order.status !== "loaded") throw new HttpError(400, "Only loaded orders can be delivered");

  const invoiceLines = [];
  const updatedLines = [];
  for (const line of order.lines) {
    const delivered = lines.find((l) => l.productId === String(line.product));
    const actualQty = delivered ? delivered.actualQty : 0;
    if (actualQty > line.qty) throw new HttpError(400, `Actual quantity for ${line.productName} cannot exceed ordered quantity`);
    if (actualQty > 0) {
      const updated = await VanStock.findOneAndUpdate(
        { driverName: order.driverName, product: line.product, qty: { $gte: actualQty } },
        { $inc: { qty: -actualQty } },
      );
      if (!updated) throw new HttpError(400, `Insufficient van stock for ${line.productName}`);
      invoiceLines.push({ productName: line.productName, qty: actualQty, rate: line.rate, amount: actualQty * line.rate });
    }
    updatedLines.push({ ...line.toObject(), deliveredQty: actualQty });
  }
  const total = invoiceLines.reduce((sum, l) => sum + l.amount, 0);
  const invoice = await Invoice.create({
    order: order._id,
    shop: order.shop,
    shopName: order.shopName,
    driverName: order.driverName,
    date: date || today(),
    lines: invoiceLines,
    total,
  });

  order.set({ status: "delivered", lines: updatedLines });
  await order.save();
  return { order, invoice };
}
