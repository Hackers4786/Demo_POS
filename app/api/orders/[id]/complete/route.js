import connectDB from "@/lib/mongodb";
import Order from "@/models/Order";
import KhataEntry from "@/models/KhataEntry";
import ShopSetting from "@/models/ShopSetting";
import { fail, handle, json } from "@/lib/http";
import { isId } from "@/lib/validate";
import { dateKey } from "@/lib/dates";
import { addToDailySales } from "@/lib/sales";
import { getBridgeStatus, sendWhatsAppDocument } from "@/lib/whatsappBridge";
import { buildBillPdf } from "@/lib/billPdf";
import { getShopInfo } from "@/lib/shops";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const PATCH = handle(async (req, { params }) => {
  const { id } = await params;
  if (!isId(id)) return fail("Invalid order id");
  const body = await req.json().catch(() => ({}));
  const paymentType = body?.paymentType === "udhaar" ? "udhaar" : undefined;
  await connectDB();

  // Atomic guard: only a PENDING order can be flipped, so a double click or two
  // devices can never add the same order to the daily total twice.
  const completedAt = new Date();
  const setFields = { status: "completed", completedAt };
  if (paymentType) setFields.paymentType = paymentType;

  const order = await Order.findOneAndUpdate(
    { _id: id, status: "pending" },
    { $set: setFields },
    { new: true }
  ).lean();

  if (!order) {
    const exists = await Order.exists({ _id: id });
    return exists
      ? fail("Order is not pending (already completed or cancelled)", 409)
      : fail("Order not found", 404);
  }

  try {
    const sale = await addToDailySales(dateKey(completedAt), order.totalAmount);

    // If completed on Udhaar (and not already logged at creation), add Khata entry
    if (order.paymentType === "udhaar" && order.customerPhone && order.totalAmount > 0) {
      const existing = await KhataEntry.exists({ orderId: order._id });
      if (!existing) {
        await KhataEntry.create({
          shop: order.shop || "general",
          customerPhone: order.customerPhone,
          type: "udhaar",
          amount: order.totalAmount,
          note: `Order: ${order.itemsSummary}`,
          orderId: order._id,
        }).catch(() => {});
      }
    }

    let whatsappSent = false;
    if (order.customerPhone) {
      const bridge = getBridgeStatus();
      if (bridge.status === "connected") {
        const savedSetting = await ShopSetting.findOne({ shop: order.shop || "general" }).lean();
        const shopInfo = getShopInfo(order.shop);
        const shopName = savedSetting?.shopName || shopInfo.shopName;
        const shortId = String(order._id).slice(-6).toUpperCase();
        const pdf = await buildBillPdf(order, bridge.connectedUser?.phone || "", savedSetting);
        const caption =
          `✅ *${shopName}* — Bill #${shortId}\n` +
          `Aapka order complete ho gaya hai!\n` +
          `Total Bill: Rs ${order.totalAmount.toLocaleString("en-PK")}\n` +
          `Thank you for shopping with us!`;
        const res = await sendWhatsAppDocument(
          order.customerPhone,
          pdf,
          `Bill-${shortId}.pdf`,
          caption
        );
        whatsappSent = res.sent;
      }
    }
    return json({ order, sale, whatsappSent });
  } catch (err) {
    // Roll the status back so the order can be completed again, never counted twice.
    await Order.updateOne({ _id: id }, { $set: { status: "pending", completedAt: null } });
    throw err;
  }
});
