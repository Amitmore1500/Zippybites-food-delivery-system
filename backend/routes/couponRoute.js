import express from "express";
import {
  addCoupon,
  availableCoupons,
  deactivateCoupon,
  deleteCoupon,
  listCoupons,
  validateCoupon,
} from "../controllers/couponController.js";
import authMiddleware from "../middleware/auth.js";

const couponRouter = express.Router();

couponRouter.get("/available", availableCoupons);
couponRouter.post("/validate", authMiddleware, validateCoupon);
couponRouter.post("/add", authMiddleware, addCoupon);
couponRouter.get("/list", authMiddleware, listCoupons);
couponRouter.post("/deactivate", authMiddleware, deactivateCoupon);
couponRouter.post("/delete", authMiddleware, deleteCoupon);

export default couponRouter;
