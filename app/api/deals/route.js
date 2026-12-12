import connectDB from "@/lib/mongodb";
import MenuItem from "@/models/MenuItem";
import Deal from "@/models/Deal";
import { fail, handle, json } from "@/lib/http";
import { clean, isId, toMoney, toQty } from "@/lib/validate";
import { resolveShopSlug } from "@/lib/shops";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  await connectDB();
  const rawShop = new URL(req.url).searchParams.get("shop");
  const shop = resolveShopSlug(rawShop);
  const query = shop && shop !== "all" ? { shop } : {};
  const deals = await Deal.find(query).sort({ createdAt: -1 }).lean();
  return json({ deals });
});

// Body: { title, dealPrice, items: [{ menuItemId, quantity }] }
export const POST = handle(async (req) => {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("Invalid JSON body");

  const title = clean(body.title, 120);
  const dealPrice = toMoney(body.dealPrice);
  const reqs = (Array.isArray(body.items) ? body.items : []).filter((r) => toQty(r?.quantity));
  if (!title) return fail("Deal title is required");
  if (dealPrice === null) return fail("dealPrice must be a number ≥ 0");
  if (!reqs.length) return fail("Select at least one menu item");
  if (reqs.some((r) => !isId(r.menuItemId))) return fail("Invalid menu item id");

  await connectDB();
  const docs = await MenuItem.find({ _id: { $in: reqs.map((r) => r.menuItemId) } }).lean();
  const byId = new Map(docs.map((d) => [String(d._id), d]));

  const items = [];
  for (const r of reqs) {
    const doc = byId.get(String(r.menuItemId));
    if (!doc) return fail("A selected menu item no longer exists", 404);
    items.push({ menuItemId: doc._id, name: doc.name, quantity: toQty(r.quantity) });
  }

  const shop = resolveShopSlug(body.shop);
  const deal = await Deal.create({
    title,
    items,
    dealPrice,
    shop: shop && shop !== "all" ? shop : docs[0]?.shop || "general",
  });
  return json({ deal }, 201);
});
