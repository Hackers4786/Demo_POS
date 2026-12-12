import connectDB from "@/lib/mongodb";
import Deal from "@/models/Deal";
import { fail, handle, json } from "@/lib/http";
import { clean, isId, toMoney } from "@/lib/validate";

export const dynamic = "force-dynamic";

export const PATCH = handle(async (req, { params }) => {
  const { id } = await params;
  if (!isId(id)) return fail("Invalid deal id");
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("Invalid JSON body");

  const set = {};
  if (body.dealPrice !== undefined) {
    const price = toMoney(body.dealPrice);
    if (price === null) return fail("dealPrice must be a number ≥ 0");
    set.dealPrice = price;
  }
  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") return fail("isActive must be true or false");
    set.isActive = body.isActive;
  }
  if (body.title !== undefined) {
    const title = clean(body.title, 120);
    if (!title) return fail("Title cannot be empty");
    set.title = title;
  }
  if (!Object.keys(set).length) return fail("Nothing to update");

  await connectDB();
  const deal = await Deal.findByIdAndUpdate(id, { $set: set }, { new: true }).lean();
  if (!deal) return fail("Deal not found", 404);
  return json({ deal });
});

export const DELETE = handle(async (_req, { params }) => {
  const { id } = await params;
  if (!isId(id)) return fail("Invalid deal id");

  await connectDB();
  const deal = await Deal.findByIdAndDelete(id).lean();
  if (!deal) return fail("Deal not found", 404);
  return json({ ok: true, id });
});
