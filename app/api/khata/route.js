import connectDB from "@/lib/mongodb";
import KhataEntry from "@/models/KhataEntry";
import ShopSetting from "@/models/ShopSetting";
import { getShopInfo, resolveShopSlug } from "@/lib/shops";
import { sendWhatsAppMessage } from "@/lib/whatsappBridge";
import { fail, handle, json } from "@/lib/http";
import { clean, toMoney } from "@/lib/validate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = handle(async (req) => {
  await connectDB();
  const rawShop = new URL(req.url).searchParams.get("shop");
  const shop = resolveShopSlug(rawShop);
  const query = shop && shop !== "all" ? { shop } : {};

  const entries = await KhataEntry.find(query).sort({ createdAt: -1 }).limit(300).lean();

  const byPhone = new Map();
  for (const e of entries) {
    const key = e.customerPhone;
    const acc = byPhone.get(key) || {
      customerPhone: e.customerPhone,
      customerName: e.customerName || "",
      shop: e.shop,
      totalUdhaar: 0,
      totalPaid: 0,
      balance: 0,
      lastDate: e.createdAt,
      count: 0,
    };
    if (!acc.customerName && e.customerName) acc.customerName = e.customerName;
    if (e.type === "udhaar") acc.totalUdhaar += e.amount;
    else acc.totalPaid += e.amount;
    acc.balance = Math.max(0, Math.round((acc.totalUdhaar - acc.totalPaid) * 100) / 100);
    acc.count += 1;
    byPhone.set(key, acc);
  }

  const customers = [...byPhone.values()].sort((a, b) => b.balance - a.balance);
  const totalReceivable = customers.reduce((s, c) => s + c.balance, 0);

  return json({
    customers,
    totalReceivable,
    entries: entries.slice(0, 60),
  });
});

export const POST = handle(async (req) => {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("Invalid JSON body");

  await connectDB();

  // Optional: send WhatsApp payment reminder directly via connected bridge
  if (body.action === "remind") {
    const phone = clean(body.customerPhone, 30);
    const balance = toMoney(body.balance);
    if (!phone || !balance) return fail("Phone and balance are required");
    const shopId = resolveShopSlug(body.shop) || "general";
    const saved = await ShopSetting.findOne({ shop: shopId }).lean();
    const shopName = saved?.shopName || getShopInfo(shopId).shopName;

    const text =
      `📒 *${shopName} — Payment Reminder*\n` +
      `Assalam-o-Alaikum${body.customerName ? ` ${body.customerName}` : ""},\n` +
      `Aapka baqaya Khata / Udhaar balance: *Rs ${Math.round(balance).toLocaleString("en-PK")}*.\n` +
      `Barah-e-karam jald adaigi kar dein. Shukriya!`;
    const res = await sendWhatsAppMessage(phone, text);
    return json({ ok: true, whatsappSent: res.sent, reason: res.reason || "" });
  }

  const customerPhone = clean(body.customerPhone, 30);
  const customerName = clean(body.customerName, 80);
  const type = body.type === "payment" ? "payment" : "udhaar";
  const amount = toMoney(body.amount);
  const note = clean(body.note, 200);
  const shop = resolveShopSlug(body.shop);

  if (!customerPhone) return fail("Customer phone is required");
  if (amount === null || amount <= 0) return fail("Amount must be greater than 0");

  const entry = await KhataEntry.create({
    shop: shop && shop !== "all" ? shop : "general",
    customerName,
    customerPhone,
    type,
    amount,
    note,
  });

  return json({ entry }, 201);
});
