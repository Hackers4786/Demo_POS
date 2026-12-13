import connectDB from "@/lib/mongodb";
import Order from "@/models/Order";
import ShopSetting from "@/models/ShopSetting";
import { fail, handle, json } from "@/lib/http";
import { clean, isId, toMoney } from "@/lib/validate";
import { getBridgeStatus, sendWhatsAppDocument } from "@/lib/whatsappBridge";
import { buildBillPdf } from "@/lib/billPdf";
import { getShopInfo } from "@/lib/shops";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Lets the owner fix the amount (and summary) of a PENDING order, e.g. a WhatsApp
// message the parser couldn't price. Completed/cancelled orders are locked.
export const PATCH = handle(async (req, { params }) => {
  const { id } = await params;
  if (!isId(id)) return fail("Invalid order id");
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("Invalid JSON body");

  const set = {};
  if (body.totalAmount !== undefined) {
    const total = toMoney(body.totalAmount);
    if (total === null) return fail("totalAmount must be a number ≥ 0");
    set.totalAmount = total;
    set.needsReview = false;
  }
  if (body.itemsSummary !== undefined) {
    const s = clean(body.itemsSummary);
    if (!s) return fail("itemsSummary cannot be empty");
    set.itemsSummary = s;
  }
  if (!Object.keys(set).length) return fail("Nothing to update");

  await connectDB();
  const order = await Order.findOneAndUpdate(
    { _id: id, status: "pending" },
    { $set: set },
    { new: true }
  ).lean();
  if (!order) return fail("Order not found or no longer pending", 409);

  let whatsappSent = false;
  if (body.totalAmount !== undefined && order.customerPhone) {
    const bridge = getBridgeStatus();
    if (bridge.status === "connected") {
      const savedSetting = await ShopSetting.findOne({ shop: order.shop || "general" }).lean();
      const shopInfo = getShopInfo(order.shop);
      const displayShopName = savedSetting?.shopName || shopInfo.shopName;
      const shortId = String(order._id).slice(-6).toUpperCase();
      const pdf = await buildBillPdf(order, bridge.connectedUser?.phone || "", savedSetting);
      const caption =
        `💰 *${displayShopName}* — Bill #${shortId}\n` +
        `Aapke order ki price confirm ho gayi hai!\n` +
        `Total Bill: Rs ${order.totalAmount.toLocaleString("en-PK")}\n` +
        `Shukriya!`;
      const res = await sendWhatsAppDocument(
        order.customerPhone,
        pdf,
        `Bill-${shortId}.pdf`,
        caption
      );
      whatsappSent = res.sent;
    }
  }

  return json({ order, whatsappSent });
});
