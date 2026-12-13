import mongoose from "mongoose";

const KhataEntrySchema = new mongoose.Schema(
  {
    shop: { type: String, default: "general", index: true },
    customerName: { type: String, trim: true, default: "" },
    customerPhone: { type: String, required: true, trim: true, index: true },
    type: { type: String, enum: ["udhaar", "payment"], required: true },
    amount: { type: Number, required: true, min: 0 },
    note: { type: String, trim: true, default: "" },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
  },
  { timestamps: true }
);

KhataEntrySchema.index({ shop: 1, createdAt: -1 });

export default mongoose.models.KhataEntry || mongoose.model("KhataEntry", KhataEntrySchema);
