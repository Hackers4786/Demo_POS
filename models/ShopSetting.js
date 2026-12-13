import mongoose from "mongoose";

const ShopSettingSchema = new mongoose.Schema(
  {
    shop: { type: String, required: true, unique: true, index: true },
    shopName: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "" },
    phone: { type: String, trim: true, default: "" },
    receiptFooter: { type: String, trim: true, default: "Thank you for shopping with us!" },
  },
  { timestamps: true }
);

export default mongoose.models.ShopSetting || mongoose.model("ShopSetting", ShopSettingSchema);
