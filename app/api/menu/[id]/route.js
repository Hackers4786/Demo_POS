import connectDB from "@/lib/mongodb";
import MenuItem from "@/models/MenuItem";
import { fail, handle, json } from "@/lib/http";
import { clean, isId, toMoney } from "@/lib/validate";

export const dynamic = "force-dynamic";

// Past orders keep their own totalAmount, so editing prices here never rewrites history.
export const PATCH = handle(async (req, { params }) => {
  const { id } = await params;
  if (!isId(id)) return fail("Invalid menu item id");
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("Invalid JSON body");

  const set = {};
  if (body.name !== undefined) {
    const name = clean(body.name, 120);
    if (!name) return fail("Name cannot be empty");
    set.name = name;
  }
  if (body.price !== undefined) {
    const price = toMoney(body.price);
    if (price === null) return fail("Price must be a number ≥ 0");
    set.price = price;
  }
  if (body.isAvailable !== undefined) {
    if (typeof body.isAvailable !== "boolean") return fail("isAvailable must be true or false");
    set.isAvailable = body.isAvailable;
  }
  if (body.stock !== undefined) {
    const stock = toMoney(body.stock);
    if (stock === null) return fail("Stock must be a number ≥ 0");
    set.stock = Math.floor(stock);
  }
  if (body.lowStockAt !== undefined) {
    const lowStockAt = toMoney(body.lowStockAt);
    if (lowStockAt === null) return fail("lowStockAt must be a number ≥ 0");
    set.lowStockAt = Math.floor(lowStockAt);
  }
  if (!Object.keys(set).length) return fail("Nothing to update");

  await connectDB();
  const item = await MenuItem.findByIdAndUpdate(id, { $set: set }, { new: true }).lean();
  if (!item) return fail("Menu item not found", 404);
  return json({ item });
});

export const DELETE = handle(async (_req, { params }) => {
  const { id } = await params;
  if (!isId(id)) return fail("Invalid menu item id");

  await connectDB();
  const item = await MenuItem.findByIdAndDelete(id).lean();
  if (!item) return fail("Menu item not found", 404);
  return json({ ok: true, id });
});
