import connectDB from "@/lib/mongodb";
import MenuItem from "@/models/MenuItem";
import Deal from "@/models/Deal";
import Order from "@/models/Order";
import { fail, handle, json } from "@/lib/http";
import { clean, isId, toMoney, toQty } from "@/lib/validate";
import { lineFromDeal, lineFromItem, summarize, totalOf } from "@/lib/orderBuilder";
import { detectShopForOrder, resolveShopSlug } from "@/lib/shops";

export const dynamic = "force-dynamic";

// Body: { items: [{ menuItemId, quantity }], deals: [{ dealId, quantity }],
//         customerPhone?, notes?, totalAmount? }
export const POST = handle(async (req) => {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("Invalid JSON body");

  const itemReqs = (Array.isArray(body.items) ? body.items : []).filter((r) => toQty(r?.quantity));
  const dealReqs = (Array.isArray(body.deals) ? body.deals : []).filter((r) => toQty(r?.quantity));
  if (!itemReqs.length && !dealReqs.length) return fail("Add at least one item or deal");

  if (itemReqs.some((r) => !isId(r.menuItemId))) return fail("Invalid menu item id");
  if (dealReqs.some((r) => !isId(r.dealId))) return fail("Invalid deal id");

  await connectDB();
  const [menuDocs, dealDocs] = await Promise.all([
    MenuItem.find({ _id: { $in: itemReqs.map((r) => r.menuItemId) } }).lean(),
    Deal.find({ _id: { $in: dealReqs.map((r) => r.dealId) } }).lean(),
  ]);
  const menuById = new Map(menuDocs.map((d) => [String(d._id), d]));
  const dealById = new Map(dealDocs.map((d) => [String(d._id), d]));

  const lines = [];
  for (const r of itemReqs) {
    const doc = menuById.get(String(r.menuItemId));
    if (!doc) return fail("A selected menu item no longer exists", 404);
    if (!doc.isAvailable) return fail(`"${doc.name}" is currently unavailable`);
    lines.push(lineFromItem(doc, toQty(r.quantity)));
  }
  for (const r of dealReqs) {
    const doc = dealById.get(String(r.dealId));
    if (!doc) return fail("A selected deal no longer exists", 404);
    if (!doc.isActive) return fail(`Deal "${doc.title}" is not active`);
    lines.push(lineFromDeal(doc, toQty(r.quantity)));
  }

  let totalAmount = totalOf(lines);
  const hasOverride =
    body.totalAmount !== undefined && body.totalAmount !== null && body.totalAmount !== "";
  if (hasOverride) {
    const override = toMoney(body.totalAmount);
    if (override === null) return fail("totalAmount must be a number ≥ 0");
    totalAmount = override;
  }

  const reqShop = resolveShopSlug(body.shop);
  const order = await Order.create({
    shop: reqShop && reqShop !== "all" ? reqShop : detectShopForOrder(lines),
    source: "manual",
    customerPhone: clean(body.customerPhone, 30) || undefined,
    notes: clean(body.notes) || undefined,
    itemsSummary: summarize(lines),
    totalAmount,
    status: "pending",
  });

  return json({ order }, 201);
});
