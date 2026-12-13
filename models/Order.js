import mongoose from "mongoose";

const OrderSchema = new mongoose.Schema(
  {
    shop: { type: String, default: "general", index: true },
    source: { type: String, enum: ["whatsapp", "manual"], required: true },
    customerPhone: { type: String, trim: true },
    rawMessage: { type: String }, // original WhatsApp text
    notes: { type: String }, // manual-order notes
    itemsSummary: { type: String, required: true },
    subtotal: { type: Number, default: 0, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    deliveryFee: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    paymentType: { type: String, enum: ["cash", "udhaar"], default: "cash" },
    needsReview: { type: Boolean, default: false }, // WhatsApp text we couldn't fully price
    status: {
      type: String,
      enum: ["pending", "completed", "cancelled"],
      default: "pending",
      index: true,
    },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

OrderSchema.index({ createdAt: -1 });

export default mongoose.models.Order || mongoose.model("Order", OrderSchema);
