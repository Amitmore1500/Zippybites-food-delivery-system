import mongoose from "mongoose";

export const orderStatuses = [
  "Pending",
  "Food Processing",
  "Out For Delivery",
  "Cancelled",
  "Delivered",
];

const orderSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    items: { type: Array, required: true },
    subtotal: { type: Number, default: 0 },
    deliveryFee: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    coupon: { type: Object, default: null },
    amount: { type: Number, required: true },
    address: { type: Object, required: true },
    status: {
      type: String,
      enum: orderStatuses,
      default: "Pending",
    },
    date: { type: Date, default: Date.now },
    payment: { type: Boolean, default: false },
    paymentStatus: { type: String, default: "pending" },
    paymentMethod: { type: String, default: "pending" },
    paymentReference: { type: String, default: "" },
    paymentMeta: { type: Object, default: {} },
  },
  { timestamps: true }
);

const orderModel =
  mongoose.models.order || mongoose.model("order", orderSchema);

export default orderModel;
