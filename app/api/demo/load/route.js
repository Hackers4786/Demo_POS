import connectDB from "@/lib/mongodb";
import MenuItem from "@/models/MenuItem";
import Deal from "@/models/Deal";
import Order from "@/models/Order";
import DailySale from "@/models/DailySale";
import KhataEntry from "@/models/KhataEntry";
import { dateKey } from "@/lib/dates";
import { DEMO_PRESETS } from "@/lib/demoPresets";
import { handle, json } from "@/lib/http";

export const dynamic = "force-dynamic";

const SHOP_IDS = ["medical", "dairy", "bakery", "general", "fastfood"];

export const POST = handle(async () => {
  await connectDB();

  const today = dateKey();
  const now = Date.now();

  await Promise.all([
    MenuItem.deleteMany({}),
    Deal.deleteMany({}),
    Order.deleteMany({}),
    DailySale.deleteMany({}),
    KhataEntry.deleteMany({}),
  ]);

  let totalItems = 0;
  let totalDeals = 0;
  const allOrders = [];

  for (const shopId of SHOP_IDS) {
    const preset = DEMO_PRESETS[shopId];
    if (!preset) continue;

    const insertedItems = await MenuItem.insertMany(
      preset.items.map((item, idx) => ({
        name: item.name,
        price: item.price,
        isAvailable: true,
        shop: shopId,
        stock: idx === 1 ? 3 : idx === 4 ? 4 : 24 + (idx % 5) * 6,
        lowStockAt: 5,
      }))
    );
    totalItems += insertedItems.length;

    const dealDocs = preset.deals.map((deal) => ({
      title: deal.title,
      dealPrice: deal.dealPrice,
      isActive: true,
      shop: shopId,
      items: deal.items
        .filter((di) => insertedItems[di.index])
        .map((di) => ({
          menuItemId: insertedItems[di.index]._id,
          name: insertedItems[di.index].name,
          quantity: di.quantity,
        })),
    }));
    if (dealDocs.length) {
      const insertedDeals = await Deal.insertMany(dealDocs);
      totalDeals += insertedDeals.length;
    }

    for (const o of preset.orders) {
      const createdAt = new Date(now - (o.minutesAgo || 5) * 60 * 1000);
      allOrders.push({
        shop: shopId,
        source: o.source,
        customerPhone: o.customerPhone,
        rawMessage: o.rawMessage,
        notes: o.notes,
        itemsSummary: o.itemsSummary,
        totalAmount: o.totalAmount,
        needsReview: false,
        status: o.status,
        completedAt: o.status === "completed" ? new Date(createdAt.getTime() + 5 * 60 * 1000) : null,
        createdAt,
        updatedAt: createdAt,
      });
    }
  }

  const insertedOrders = await Order.insertMany(allOrders);
  const completed = insertedOrders.filter((o) => o.status === "completed");
  const totalEarned = completed.reduce((sum, o) => sum + o.totalAmount, 0);

  const multipliers = [0.72, 0.95, 1.18, 0.86, 1.32, 1.08];
  const baseDaily = Math.max(totalEarned, 5000);
  const historyDocs = multipliers.map((mult, idx) => {
    const daysBack = 6 - idx;
    const d = new Date(now - daysBack * 24 * 60 * 60 * 1000);
    const earned = Math.round((baseDaily * mult) / 50) * 50;
    const count = Math.max(4, Math.round(completed.length * mult));
    return { date: dateKey(d), totalEarned: earned, completedCount: count };
  });
  historyDocs.push({ date: today, totalEarned, completedCount: completed.length });

  await DailySale.insertMany(historyDocs);

  // Seed realistic Udhaar / Khata customer balances across shops
  const demoKhata = [
    { shop: "medical", customerName: "Haji Rashid", customerPhone: "0300-4455661", type: "udhaar", amount: 1850, note: "Monthly BP & Sugar medicines" },
    { shop: "medical", customerName: "Haji Rashid", customerPhone: "0300-4455661", type: "payment", amount: 500, note: "Cash received" },
    { shop: "medical", customerName: "Bilal Ahmed", customerPhone: "0321-8877662", type: "udhaar", amount: 680, note: "Augmentin + Panadol" },
    { shop: "dairy", customerName: "Usman House #12", customerPhone: "0312-9900112", type: "udhaar", amount: 3500, note: "Weekly 2L daily milk" },
    { shop: "dairy", customerName: "Usman House #12", customerPhone: "0312-9900112", type: "payment", amount: 1500, note: "Partial payment received" },
    { shop: "dairy", customerName: "Tariq Sahab", customerPhone: "0333-5544331", type: "udhaar", amount: 1450, note: "Desi Ghee 500g" },
    { shop: "general", customerName: "Imran Colony", customerPhone: "0345-1122334", type: "udhaar", amount: 4200, note: "Monthly rashan (Atta, Oil, Tea)" },
    { shop: "general", customerName: "Imran Colony", customerPhone: "0345-1122334", type: "payment", amount: 2000, note: "Half paid" },
    { shop: "bakery", customerName: "Salman Event", customerPhone: "0301-7766554", type: "udhaar", amount: 2350, note: "Birthday cake & biscuits" },
    { shop: "fastfood", customerName: "Hamza Office", customerPhone: "0315-3322119", type: "udhaar", amount: 1960, note: "Staff lunch zinger combos" },
  ];
  await KhataEntry.insertMany(demoKhata);

  return json({
    ok: true,
    shops: SHOP_IDS,
    counts: {
      items: totalItems,
      deals: totalDeals,
      orders: insertedOrders.length,
      completedCount: completed.length,
      totalEarned,
    },
  });
});
