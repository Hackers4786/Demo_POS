import connectDB from "@/lib/mongodb";
import MenuItem from "@/models/MenuItem";
import Deal from "@/models/Deal";
import Order from "@/models/Order";
import { fail, handle, json } from "@/lib/http";
import { clean } from "@/lib/validate";
import { parseMessage, resolveStructured, summarize, totalOf } from "@/lib/orderBuilder";
import { detectShopForOrder } from "@/lib/shops";

export const dynamic = "force-dynamic";

// Meta WhatsApp Cloud API webhook verification handshake (optional).
export const GET = handle(async (req) => {
  const p = new URL(req.url).searchParams;
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (token && p.get("hub.mode") === "subscribe" && p.get("hub.verify_token") === token) {
    return new Response(p.get("hub.challenge") || "", { status: 200 });
  }
  return fail("Verification failed", 403);
});

// Accepts either our simple payload:
//   { from|phone, message|text, items?: [...], deals?: [...], deal? }
// or a Meta Cloud API payload (entry[].changes[].value.messages[]).
function extractIncoming(body) {
  const metaMessages = [];
  for (const entry of body?.entry || []) {
    for (const change of entry?.changes || []) {
      for (const m of change?.value?.messages || []) metaMessages.push(m);
    }
  }
  if (metaMessages.length) {
    return metaMessages.map((m) => ({
      phone: m.from,
      message: m.text?.body || m.button?.text || m.interactive?.button_reply?.title || "",
      nonText: !m.text && !m.button && !m.interactive,
    }));
  }
  return [
    {
      phone: body.from ?? body.phone,
      message: body.message ?? body.text ?? "",
      structured: body,
    },
  ];
}

export const POST = handle(async (req) => {
  const secret = process.env.WEBHOOK_SECRET;
  if (secret && req.headers.get("x-webhook-secret") !== secret) {
    return fail("Unauthorized", 401);
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("Invalid JSON body");

  const incoming = extractIncoming(body);
  const hasStructured = (s) => s && (s.items?.length || s.deals?.length || s.deal || s.dealId);
  if (!incoming.some((i) => i.message || hasStructured(i.structured) || i.nonText)) {
    return json({ ok: true, orders: [] }); // e.g. Meta status callbacks – nothing to do
  }

  await connectDB();
  const [menuItems, deals] = await Promise.all([MenuItem.find().lean(), Deal.find().lean()]);

  const created = [];
  for (const inc of incoming) {
    const message = clean(String(inc.message ?? ""), 2000);
    let lines = [];
    let unmatched = [];

    if (hasStructured(inc.structured)) {
      const r = resolveStructured(inc.structured, menuItems, deals);
      lines = r.lines;
      unmatched = r.unresolved;
    }
    if (!lines.length && message) {
      const r = parseMessage(message, menuItems, deals);
      lines = r.lines;
      unmatched = r.unmatched;
    }

    const needsReview = lines.length === 0 || unmatched.length > 0;
    const itemsSummary = lines.length
      ? summarize(lines) + (unmatched.length ? ` (needs review: ${unmatched.join(" ")})` : "")
      : `⚠ Needs review: ${message || "(non-text message)"}`;

    const shop = detectShopForOrder(lines, message);
    const order = await Order.create({
      shop,
      source: "whatsapp",
      customerPhone: clean(String(inc.phone ?? ""), 30) || undefined,
      rawMessage: message || undefined,
      itemsSummary,
      totalAmount: totalOf(lines),
      needsReview,
      status: "pending",
    });
    created.push(order);
  }

  return json({ order: created[0], orders: created }, 201);
});
