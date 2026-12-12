// Optional: inserts a sample menu + deal so you can test the WhatsApp webhook right away.
// Run:  npm run seed
import mongoose from "mongoose";

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("MONGODB_URI missing – create .env.local first.");
  process.exit(1);
}

await mongoose.connect(uri);
const db = mongoose.connection.db;
const menu = db.collection("menuitems");
const deals = db.collection("deals");

if ((await menu.countDocuments()) > 0) {
  console.log("Menu already has items – nothing seeded.");
} else {
  const now = new Date();
  const items = [
    ["Margherita Pizza", 900],
    ["Pepperoni Pizza", 1200],
    ["Chicken Fajita Pizza", 1300],
    ["Garlic Bread", 350],
    ["Cold Drink", 120],
  ].map(([name, price]) => ({ name, price, isAvailable: true, createdAt: now, updatedAt: now, __v: 0 }));
  const { insertedIds } = await menu.insertMany(items);

  await deals.insertOne({
    title: "Family Deal",
    items: [
      { menuItemId: insertedIds[1], name: items[1].name, quantity: 1 },
      { menuItemId: insertedIds[3], name: items[3].name, quantity: 1 },
      { menuItemId: insertedIds[4], name: items[4].name, quantity: 2 },
    ],
    dealPrice: 1600,
    isActive: true,
    createdAt: now,
    updatedAt: now,
    __v: 0,
  });
  console.log("Seeded 5 menu items and 1 deal.");
}
await mongoose.disconnect();
