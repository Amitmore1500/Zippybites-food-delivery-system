import express from "express";
import {
  deleteReview,
  listReviews,
  publicReviews,
  submitReview,
  toggleFeaturedReview,
  updateReviewStatus,
} from "../controllers/reviewController.js";
import authMiddleware from "../middleware/auth.js";

const reviewRouter = express.Router();

reviewRouter.get("/public", publicReviews);
reviewRouter.post("/submit", authMiddleware, submitReview);
reviewRouter.get("/list", authMiddleware, listReviews);
reviewRouter.post("/status", authMiddleware, updateReviewStatus);
reviewRouter.post("/feature", authMiddleware, toggleFeaturedReview);
reviewRouter.post("/delete", authMiddleware, deleteReview);

export default reviewRouter;
