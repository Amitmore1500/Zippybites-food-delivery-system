import mongoose from "mongoose";

export const reviewStatuses = ["pending", "approved", "rejected"];

const reviewSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    userName: { type: String, required: true, trim: true },
    orderId: { type: String, required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, maxlength: 600 },
    status: {
      type: String,
      enum: reviewStatuses,
      default: "pending",
      index: true,
    },
    isFeatured: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

reviewSchema.index({ userId: 1, orderId: 1 }, { unique: true });

const reviewModel =
  mongoose.models.review || mongoose.model("review", reviewSchema);

export default reviewModel;
