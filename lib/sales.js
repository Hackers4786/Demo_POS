import DailySale from "@/models/DailySale";

// Atomically adds to a day's totals, creating the day's document if needed.
// Retries once if two requests race to create the same day (unique index).
export async function addToDailySales(date, amount) {
  const run = () =>
    DailySale.findOneAndUpdate(
      { date },
      { $inc: { totalEarned: amount, completedCount: 1 } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();
  try {
    return await run();
  } catch (err) {
    if (err?.code === 11000) return await run();
    throw err;
  }
}
