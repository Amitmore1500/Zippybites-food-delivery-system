import mongoose from "mongoose";
import { couponCodePattern } from "../utils/couponUtils.js";

export const couponDiscountTypes = ["fixed", "percentage"];

const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      match: couponCodePattern,
    },
    discountType: {
      type: String,
      enum: couponDiscountTypes,
      required: true,
    },
    discountValue: { type: Number, required: true, min: 1 },
    minPurchaseAmount: { type: Number, required: true, min: 0, default: 0 },
    expiryDate: { type: Date, required: true },
    active: { type: Boolean, default: true },
    usedBy: { type: [String], default: [] },
  },
  { timestamps: true }
);

couponSchema.pre("validate", function normalizeCode(next) {
  if (this.code) {
    this.code = this.code.trim().toUpperCase();
  }

  next();
});

couponSchema.index({ code: 1 }, { unique: true });
couponSchema.index({ active: 1, expiryDate: 1 });

const couponModel =
  mongoose.models.coupon || mongoose.model("coupon", couponSchema);

export default couponModel;
