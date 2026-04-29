import mongoose from "mongoose";
import validator from "validator";
import orderModel from "../models/orderModel.js";
import reviewModel from "../models/reviewModel.js";
import userModel from "../models/userModel.js";

const isAdminUser = async (userId) => {
  const userData = await userModel.findById(userId);
  return userData?.role === "admin";
};

const requireAdmin = async (req, res) => {
  const userId = req.userId || req.body.userId;
  const isAdmin = userId ? await isAdminUser(userId) : false;

  if (!isAdmin) {
    res.json({ success: false, message: "You are not an admin" });
    return false;
  }

  return true;
};

const sanitizeComment = (comment) =>
  validator.escape(String(comment || "").trim()).slice(0, 600);

const serializeReview = (review) => {
  const plainReview =
    typeof review?.toObject === "function" ? review.toObject() : review;

  if (!plainReview) {
    return null;
  }

  return {
    ...plainReview,
    createdAt: plainReview.createdAt
      ? new Date(plainReview.createdAt).toISOString()
      : new Date().toISOString(),
  };
};

const submitReview = async (req, res) => {
  try {
    const userId = req.userId || req.body.userId;
    const { orderId } = req.body;
    const rating = Number(req.body.rating);
    const comment = sanitizeComment(req.body.comment);

    if (!userId) {
      return res.json({ success: false, message: "Authentication failed" });
    }

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.json({ success: false, message: "Valid order id is required" });
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.json({ success: false, message: "Rating must be between 1 and 5" });
    }

    if (!comment || comment.length < 3) {
      return res.json({ success: false, message: "Please write a short review" });
    }

    const order = await orderModel.findOne({ _id: orderId, userId });
    if (!order) {
      return res.json({ success: false, message: "Order not found" });
    }

    if (!["paid", "cash_on_delivery"].includes(order.paymentStatus)) {
      return res.json({
        success: false,
        message: "You can review only after order confirmation",
      });
    }

    const user = await userModel.findById(userId);
    const review = await reviewModel.create({
      userId,
      userName: user?.name || "Zippybites Customer",
      orderId,
      rating,
      comment,
    });

    return res.json({
      success: true,
      message: "Thank you! Your review is under moderation",
      data: serializeReview(review),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.json({
        success: false,
        message: "You have already submitted a review for this order",
      });
    }

    console.log(error);
    return res.json({ success: false, message: "Unable to submit review" });
  }
};

const publicReviews = async (req, res) => {
  try {
    const reviews = await reviewModel
      .find({ status: "approved" })
      .sort({ isFeatured: -1, createdAt: -1 })
      .limit(12);

    return res.json({
      success: true,
      data: reviews.map((review) => serializeReview(review)),
    });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Unable to load reviews" });
  }
};

const listReviews = async (req, res) => {
  try {
    if (!(await requireAdmin(req, res))) {
      return;
    }

    const reviews = await reviewModel.find({}).sort({ createdAt: -1 });
    return res.json({
      success: true,
      data: reviews.map((review) => serializeReview(review)),
    });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Unable to load reviews" });
  }
};

const updateReviewStatus = async (req, res) => {
  try {
    if (!(await requireAdmin(req, res))) {
      return;
    }

    const { reviewId, status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(reviewId)) {
      return res.json({ success: false, message: "Review not found" });
    }

    if (!["approved", "pending", "rejected"].includes(status)) {
      return res.json({ success: false, message: "Invalid review status" });
    }

    const update = { status };
    if (status !== "approved") {
      update.isFeatured = false;
    }

    const review = await reviewModel.findByIdAndUpdate(reviewId, update, {
      new: true,
      runValidators: true,
    });

    if (!review) {
      return res.json({ success: false, message: "Review not found" });
    }

    return res.json({
      success: true,
      message: status === "approved" ? "Review approved" : "Review updated",
      data: serializeReview(review),
    });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Unable to update review" });
  }
};

const toggleFeaturedReview = async (req, res) => {
  try {
    if (!(await requireAdmin(req, res))) {
      return;
    }

    const { reviewId, isFeatured } = req.body;

    if (!mongoose.Types.ObjectId.isValid(reviewId)) {
      return res.json({ success: false, message: "Review not found" });
    }

    const featured = Boolean(isFeatured);
    const update = { isFeatured: featured };
    if (featured) {
      update.status = "approved";
    }

    const review = await reviewModel.findByIdAndUpdate(reviewId, update, {
      new: true,
      runValidators: true,
    });

    if (!review) {
      return res.json({ success: false, message: "Review not found" });
    }

    return res.json({
      success: true,
      message: review.isFeatured ? "Review featured" : "Review unfeatured",
      data: serializeReview(review),
    });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Unable to update review" });
  }
};

const deleteReview = async (req, res) => {
  try {
    if (!(await requireAdmin(req, res))) {
      return;
    }

    const { reviewId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(reviewId)) {
      return res.json({ success: false, message: "Review not found" });
    }

    const review = await reviewModel.findByIdAndDelete(reviewId);
    if (!review) {
      return res.json({ success: false, message: "Review not found" });
    }

    return res.json({ success: true, message: "Review deleted" });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Unable to delete review" });
  }
};

export {
  deleteReview,
  listReviews,
  publicReviews,
  submitReview,
  toggleFeaturedReview,
  updateReviewStatus,
};
