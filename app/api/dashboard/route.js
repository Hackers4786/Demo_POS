import connectDB from "@/lib/mongodb";
import Order from "@/models/Order";
import DailySale from "@/models/DailySale";
import { dateKey } from "@/lib/dates";
import { resolveShopSlug } from "@/lib/shops";
import { handle, json } from "@/lib/http";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  await connectDB();
  const today = dateKey();
  const rawShop = new URL(req.url).searchParams.get("shop");
  const shop = resolveShopSlug(rawShop);
  const query = shop && shop !== "all" ? { shop } : {};

  const [dailySale, pendingCount, orders] = await Promise.all([
    !shop || shop === "all" ? DailySale.findOne({ date: today }).lean() : Promise.resolve(null),
    Order.countDocuments({ ...query, status: "pending" }),
    Order.find(query).sort({ createdAt: -1 }).limit(200).lean(),
  ]);

  let sale;
  if (!shop || shop === "all") {
    sale = dailySale || { date: today, totalEarned: 0, completedCount: 0 };
  } else {
    const completedToday = orders.filter(
      (o) => o.status === "completed" && dateKey(new Date(o.completedAt || o.createdAt)) === today
    );
    sale = {
      date: today,
      totalEarned: completedToday.reduce((sum, o) => sum + (o.totalAmount || 0), 0),
      completedCount: completedToday.length,
    };
  }

  return json({
    today,
    shop: shop || "all",
    sale,
    pendingCount,
    orders,
  });
});
