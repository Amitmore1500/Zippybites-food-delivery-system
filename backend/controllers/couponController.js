import mongoose from "mongoose";
import couponModel, { couponDiscountTypes } from "../models/couponModel.js";
import userModel from "../models/userModel.js";
import {
  calculateCouponDiscount,
  isValidCouponCode,
  normalizeCouponCode,
  parseCouponExpiryDate,
  serializeCoupon,
} from "../utils/couponUtils.js";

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

const hasRequiredValue = (value) =>
  value !== undefined && value !== null && String(value).trim() !== "";

const validateCouponFields = (body) => {
  if (
    !hasRequiredValue(body.code) ||
    !hasRequiredValue(body.discountType) ||
    !hasRequiredValue(body.discountValue) ||
    !hasRequiredValue(body.minPurchaseAmount) ||
    !hasRequiredValue(body.expiryDate)
  ) {
    return { error: "All coupon fields are required" };
  }

  const code = normalizeCouponCode(body.code);
  const discountType = String(body.discountType || "").trim().toLowerCase();
  const discountValue = Number(body.discountValue);
  const minPurchaseAmount = Number(body.minPurchaseAmount);
  const expiryDate = parseCouponExpiryDate(body.expiryDate);

  if (!code) {
    return { error: "Coupon code is required" };
  }

  if (!isValidCouponCode(code)) {
    return {
      error:
        "Coupon code must be 4-24 uppercase letters or numbers with no spaces",
    };
  }

  if (!couponDiscountTypes.includes(discountType)) {
    return { error: "Please select a valid discount type" };
  }

  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    return { error: "Discount value must be greater than 0" };
  }

  if (discountType === "percentage" && discountValue > 100) {
    return { error: "Percentage discount cannot be more than 100" };
  }

  if (!Number.isFinite(minPurchaseAmount) || minPurchaseAmount < 0) {
    return { error: "Minimum purchase amount cannot be negative" };
  }

  if (!expiryDate) {
    return { error: "Please select a valid expiry date" };
  }

  if (expiryDate.getTime() <= Date.now()) {
    return { error: "Expiry date must be in the future" };
  }

  return {
    data: {
      code,
      discountType,
      discountValue: Math.round(discountValue),
      minPurchaseAmount: Math.round(minPurchaseAmount),
      expiryDate,
    },
  };
};

const addCoupon = async (req, res) => {
  try {
    if (!(await requireAdmin(req, res))) {
      return;
    }

    const { data, error } = validateCouponFields(req.body);
    if (error) {
      return res.json({ success: false, message: error });
    }

    const existingCoupon = await couponModel.findOne({ code: data.code });
    if (existingCoupon) {
      return res.json({ success: false, message: "Coupon code already exists" });
    }

    const coupon = await couponModel.create(data);
    return res.json({
      success: true,
      message: "Coupon created successfully",
      data: serializeCoupon(coupon),
    });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Unable to create coupon" });
  }
};

const listCoupons = async (req, res) => {
  try {
    if (!(await requireAdmin(req, res))) {
      return;
    }

    const coupons = await couponModel
      .find({ active: true })
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      data: coupons.map((coupon) => serializeCoupon(coupon)),
    });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Unable to load coupons" });
  }
};

const availableCoupons = async (req, res) => {
  try {
    const coupons = await couponModel
      .find({ active: true, expiryDate: { $gt: new Date() } })
      .sort({ minPurchaseAmount: 1, createdAt: -1 });

    return res.json({
      success: true,
      data: coupons.map((coupon) => serializeCoupon(coupon)),
    });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Unable to load coupons" });
  }
};

const validateCouponForUser = async ({ code, subtotal, userId }) => {
  const normalizedCode = normalizeCouponCode(code);
  const normalizedSubtotal = Number(subtotal);

  if (!normalizedCode) {
    return { success: false, message: "Coupon code is required" };
  }

  if (!isValidCouponCode(normalizedCode)) {
    return {
      success: false,
      message:
        "Coupon code must be 4-24 uppercase letters or numbers with no spaces",
    };
  }

  if (!Number.isFinite(normalizedSubtotal) || normalizedSubtotal <= 0) {
    return { success: false, message: "Cart total must be greater than 0" };
  }

  const coupon = await couponModel.findOne({ code: normalizedCode });
  if (!coupon || !coupon.active) {
    return { success: false, message: "Coupon code is invalid" };
  }

  if (new Date(coupon.expiryDate).getTime() <= Date.now()) {
    return { success: false, message: "Coupon has expired" };
  }

  if (coupon.usedBy.includes(String(userId))) {
    return {
      success: false,
      message: "You have already used this coupon",
    };
  }

  if (normalizedSubtotal < coupon.minPurchaseAmount) {
    return {
      success: false,
      message: `Minimum order amount for ${coupon.code} is ₹${coupon.minPurchaseAmount}`,
    };
  }

  return {
    success: true,
    coupon,
    discountAmount: calculateCouponDiscount(coupon, normalizedSubtotal),
  };
};

const validateCoupon = async (req, res) => {
  try {
    const userId = req.userId || req.body.userId;
    const validation = await validateCouponForUser({
      code: req.body.code,
      subtotal: req.body.subtotal,
      userId,
    });

    if (!validation.success) {
      return res.json(validation);
    }

    return res.json({
      success: true,
      message: "Coupon applied successfully",
      coupon: serializeCoupon(validation.coupon, req.body.subtotal),
      discountAmount: validation.discountAmount,
    });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Unable to validate coupon" });
  }
};

const deactivateCoupon = async (req, res) => {
  try {
    if (!(await requireAdmin(req, res))) {
      return;
    }

    if (!mongoose.Types.ObjectId.isValid(req.body.id)) {
      return res.json({ success: false, message: "Coupon not found" });
    }

    const coupon = await couponModel.findByIdAndUpdate(
      req.body.id,
      { active: false },
      { new: true }
    );

    if (!coupon) {
      return res.json({ success: false, message: "Coupon not found" });
    }

    return res.json({ success: true, message: "Coupon deactivated" });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Unable to deactivate coupon" });
  }
};

const deleteCoupon = async (req, res) => {
  try {
    if (!(await requireAdmin(req, res))) {
      return;
    }

    if (!mongoose.Types.ObjectId.isValid(req.body.id)) {
      return res.json({ success: false, message: "Coupon not found" });
    }

    const coupon = await couponModel.findByIdAndDelete(req.body.id);
    if (!coupon) {
      return res.json({ success: false, message: "Coupon not found" });
    }

    return res.json({ success: true, message: "Coupon deleted" });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Unable to delete coupon" });
  }
};

export {
  addCoupon,
  availableCoupons,
  deactivateCoupon,
  deleteCoupon,
  listCoupons,
  validateCoupon,
  validateCouponForUser,
};
