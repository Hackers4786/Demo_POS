import mongoose from "mongoose";

const DealItemSchema = new mongoose.Schema(
  {
    menuItemId: { type: mongoose.Schema.Types.ObjectId, ref: "MenuItem", required: true },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1, default: 1 },
  },
  { _id: false }
);

const DealSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    items: { type: [DealItemSchema], default: [] },
    dealPrice: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true },
    shop: { type: String, default: "general", index: true },
  },
  { timestamps: true }
);

export default mongoose.models.Deal || mongoose.model("Deal", DealSchema);
