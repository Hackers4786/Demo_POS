import connectDB from "@/lib/mongodb";
import Order from "@/models/Order";
import { fail, handle, json } from "@/lib/http";
import { isId } from "@/lib/validate";
import { sendWhatsAppMessage } from "@/lib/whatsappBridge";
import { getShopInfo } from "@/lib/shops";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const PATCH = handle(async (_req, { params }) => {
  const { id } = await params;
  if (!isId(id)) return fail("Invalid order id");
  await connectDB();

  const order = await Order.findOneAndUpdate(
    { _id: id, status: "pending" },
    { $set: { status: "cancelled" } },
    { new: true }
  ).lean();

  if (!order) {
    const exists = await Order.exists({ _id: id });
    return exists
      ? fail("Only pending orders can be cancelled", 409)
      : fail("Order not found", 404);
  }
  let whatsappSent = false;
  if (order.customerPhone) {
    const shopInfo = getShopInfo(order.shop);
    const msg =
      `❌ *${shopInfo.shopName}*\n` +
      `Maazrat! Aapka order cancel kar diya gaya hai.\n` +
      `Items: ${order.itemsSummary}\n` +
      `Kisi bhi maloomat ke liye rabta karein.`;
    const res = await sendWhatsAppMessage(order.customerPhone, msg);
    whatsappSent = res.sent;
  }

  return json({ order, whatsappSent });
});
