import connectDB from "@/lib/mongodb";
import ShopSetting from "@/models/ShopSetting";
import { getShopInfo, resolveShopSlug } from "@/lib/shops";
import { fail, handle, json } from "@/lib/http";
import { clean } from "@/lib/validate";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  await connectDB();
  const rawShop = new URL(req.url).searchParams.get("shop");
  const shop = resolveShopSlug(rawShop) || "all";
  const defaults = getShopInfo(shop);
  const doc = await ShopSetting.findOne({ shop }).lean();

  return json({
    setting: {
      shop,
      shopName: doc?.shopName || defaults.shopName,
      address: doc?.address || "",
      phone: doc?.phone || "",
      receiptFooter: doc?.receiptFooter || "Thank you for shopping with us!",
    },
  });
});

export const PATCH = handle(async (req) => {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return fail("Invalid JSON body");

  const shop = resolveShopSlug(body.shop) || "all";
  const defaults = getShopInfo(shop);
  const set = {
    shopName: clean(body.shopName, 80) || defaults.shopName,
    address: clean(body.address, 200),
    phone: clean(body.phone, 40),
    receiptFooter: clean(body.receiptFooter, 160) || "Thank you for shopping with us!",
  };

  await connectDB();
  const doc = await ShopSetting.findOneAndUpdate(
    { shop },
    { $set: set },
    { upsert: true, new: true }
  ).lean();

  return json({ setting: doc });
});
