import connectDB from "@/lib/mongodb";
import MenuItem from "@/models/MenuItem";
import { fail, handle, json } from "@/lib/http";
import { clean, toMoney } from "@/lib/validate";
import { resolveShopSlug } from "@/lib/shops";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  await connectDB();
  const rawShop = new URL(req.url).searchParams.get("shop");
  const shop = resolveShopSlug(rawShop);
  const query = shop && shop !== "all" ? { shop } : {};
  const items = await MenuItem.find(query).sort({ name: 1 }).lean();
  return json({ items });
});

export const POST = handle(async (req) => {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("Invalid JSON body");
  const name = clean(body.name, 120);
  const price = toMoney(body.price);
  if (!name) return fail("Name is required");
  if (price === null) return fail("Price must be a number ≥ 0");

  await connectDB();
  const shop = resolveShopSlug(body.shop);
  const stockVal = body.stock !== undefined && body.stock !== "" ? toMoney(body.stock) : 25;
  const lowStockVal = body.lowStockAt !== undefined && body.lowStockAt !== "" ? toMoney(body.lowStockAt) : 5;
  const item = await MenuItem.create({
    name,
    price,
    stock: stockVal !== null ? Math.floor(stockVal) : 25,
    lowStockAt: lowStockVal !== null ? Math.floor(lowStockVal) : 5,
    shop: shop && shop !== "all" ? shop : "general",
  });
  return json({ item }, 201);
});
