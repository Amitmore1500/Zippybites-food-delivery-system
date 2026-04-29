export const couponCodePattern = /^[A-Z0-9]{4,24}$/;

export const normalizeCouponCode = (code) =>
  typeof code === "string" ? code.trim().toUpperCase() : "";

export const isValidCouponCode = (code) => couponCodePattern.test(code);

export const parseCouponExpiryDate = (value) => {
  if (typeof value !== "string" && !(value instanceof Date)) {
    return null;
  }

  const rawValue = value instanceof Date ? value.toISOString() : value.trim();
  const dateValue = /^\d{4}-\d{2}-\d{2}$/.test(rawValue)
    ? new Date(`${rawValue}T23:59:59.999Z`)
    : new Date(rawValue);

  return Number.isNaN(dateValue.getTime()) ? null : dateValue;
};

export const calculateCouponDiscount = (coupon, subtotal) => {
  const normalizedSubtotal = Number(subtotal);
  if (!coupon || !Number.isFinite(normalizedSubtotal) || normalizedSubtotal <= 0) {
    return 0;
  }

  const discountValue = Number(coupon.discountValue);
  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    return 0;
  }

  if (coupon.discountType === "percentage") {
    return Math.min(
      Math.floor((normalizedSubtotal * discountValue) / 100),
      normalizedSubtotal
    );
  }

  return Math.min(Math.floor(discountValue), normalizedSubtotal);
};

export const serializeCoupon = (coupon, subtotal = 0) => {
  const plainCoupon =
    typeof coupon?.toObject === "function" ? coupon.toObject() : coupon;

  if (!plainCoupon) {
    return null;
  }

  const expiryDate = plainCoupon.expiryDate
    ? new Date(plainCoupon.expiryDate)
    : null;

  return {
    _id: plainCoupon._id,
    code: plainCoupon.code,
    discountType: plainCoupon.discountType,
    discountValue: plainCoupon.discountValue,
    minPurchaseAmount: plainCoupon.minPurchaseAmount,
    expiryDate: expiryDate ? expiryDate.toISOString() : "",
    active: Boolean(plainCoupon.active),
    usedCount: Array.isArray(plainCoupon.usedBy) ? plainCoupon.usedBy.length : 0,
    isExpired: expiryDate ? expiryDate.getTime() < Date.now() : true,
    discountAmount: calculateCouponDiscount(plainCoupon, subtotal),
    createdAt: plainCoupon.createdAt,
    updatedAt: plainCoupon.updatedAt,
  };
};
