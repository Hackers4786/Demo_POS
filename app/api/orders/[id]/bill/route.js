import connectDB from "@/lib/mongodb";
import Order from "@/models/Order";
import ShopSetting from "@/models/ShopSetting";
import { buildBillPdf } from "@/lib/billPdf";
import { getBridgeStatus, sendWhatsAppDocument } from "@/lib/whatsappBridge";
import { getShopInfo } from "@/lib/shops";
import { fail, handle, json } from "@/lib/http";
import { isId } from "@/lib/validate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// GET /api/orders/[id]/bill -> download PDF bill
export const GET = handle(async (_req, { params }) => {
  const { id } = await params;
  if (!isId(id)) return fail("Invalid order id");

  await connectDB();
  const order = await Order.findById(id).lean();
  if (!order) return fail("Order not found", 404);

  const bridge = getBridgeStatus();
  const shopPhone = bridge.status === "connected" ? bridge.connectedUser?.phone || "" : "";
  const savedSetting = await ShopSetting.findOne({ shop: order.shop || "general" }).lean();
  const pdf = await buildBillPdf(order, shopPhone, savedSetting);
  const shortId = String(order._id).slice(-6).toUpperCase();

  return new Response(pdf, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Bill-${shortId}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
});

// POST /api/orders/[id]/bill -> generate PDF bill & send directly on WhatsApp
export const POST = handle(async (_req, { params }) => {
  const { id } = await params;
  if (!isId(id)) return fail("Invalid order id");

  await connectDB();
  const order = await Order.findById(id).lean();
  if (!order) return fail("Order not found", 404);
  if (!order.customerPhone) return fail("Order has no customer phone number");

  const bridge = getBridgeStatus();
  if (bridge.status !== "connected") {
    return fail("WhatsApp is not connected. Scan QR in the WhatsApp tab first.", 400);
  }

  const shopPhone = bridge.connectedUser?.phone || "";
  const savedSetting = await ShopSetting.findOne({ shop: order.shop || "general" }).lean();
  const shopInfo = getShopInfo(order.shop);
  const displayShopName = savedSetting?.shopName || shopInfo.shopName;
  const shortId = String(order._id).slice(-6).toUpperCase();
  const pdf = await buildBillPdf(order, shopPhone, savedSetting);

  const caption =
    `🧾 *${displayShopName}* — Bill #${shortId}\n` +
    `Total: Rs ${Math.round(Number(order.totalAmount || 0)).toLocaleString("en-PK")}\n` +
    `Thank you for your order!`;

  const res = await sendWhatsAppDocument(
    order.customerPhone,
    pdf,
    `Bill-${shortId}.pdf`,
    caption
  );

  if (!res.sent) {
    return fail(res.reason || "Could not send PDF on WhatsApp", 500);
  }

  return json({ ok: true, sent: true, fileName: `Bill-${shortId}.pdf` });
});
