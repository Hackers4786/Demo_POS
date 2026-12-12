import mongoose from "mongoose";

const DailySaleSchema = new mongoose.Schema({
  date: { type: String, required: true, unique: true }, // "YYYY-MM-DD"
  totalEarned: { type: Number, default: 0 },
  completedCount: { type: Number, default: 0 },
});

export default mongoose.models.DailySale || mongoose.model("DailySale", DailySaleSchema);
