import jwt from "jsonwebtoken";
import orderModel, { orderStatuses } from "../models/orderModel.js";
import userModel from "../models/userModel.js";
import foodModel from "../models/foodModel.js";
import couponModel from "../models/couponModel.js";
import mongoose from "mongoose";
import {
  calculateCouponDiscount,
  normalizeCouponCode,
} from "../utils/couponUtils.js";
import { validateCouponForUser } from "./couponController.js";
import {
  addOrderEventClient,
  broadcastOrderUpdate,
} from "../utils/orderEvents.js";

const frontend_url = process.env.FRONTEND_URL || "http://localhost:5173";
const deliveryFee = Number(process.env.DELIVERY_FEE) || 20;
const cancelWindowMs = 10 * 60 * 1000;
const onlinePaymentMethods = new Set(["upi", "card", "netbanking"]);
const supportedPaymentMethods = new Set([...onlinePaymentMethods, "cash"]);
const adminManagedStatuses = new Set(["Pending", "Food Processing", "Delivered"]);
const validOrderStatuses = new Set(orderStatuses);

const toPlainId = (id) => String(id);

const normalizeCartItems = (items) => {
  if (!Array.isArray(items)) {
    return [];
  }

  const qtyByFoodId = new Map();

  items.forEach((item) => {
    const foodId = item?._id || item?.id;
    const quantity = Number(item?.quantity || 0);
    if (!foodId || !Number.isFinite(quantity) || quantity <= 0) {
      return;
    }

    qtyByFoodId.set(toPlainId(foodId), (qtyByFoodId.get(toPlainId(foodId)) || 0) + Math.floor(quantity));
  });

  return Array.from(qtyByFoodId.entries()).map(([foodId, quantity]) => ({
    foodId,
    quantity,
  }));
};

const sanitizePaymentDetails = (paymentDetails) => {
  if (!paymentDetails || typeof paymentDetails !== "object") {
    return {};
  }

  const allowedKeys = [
    "upiId",
    "bank",
    "cardLast4",
    "cardHolder",
    "accountMask",
    "note",
  ];

  const safeDetails = {};
  allowedKeys.forEach((key) => {
    const value = paymentDetails[key];
    if (typeof value === "string" && value.trim()) {
      safeDetails[key] = value.trim().slice(0, 80);
    }
  });

  return safeDetails;
};

const buildPaymentReference = (paymentMethod) => {
  const prefixByMethod = {
    upi: "UPI",
    card: "CRD",
    netbanking: "NBT",
    cash: "COD",
  };

  const prefix = prefixByMethod[paymentMethod] || "PAY";
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;
};

const isAdminUser = async (userId) => {
  const userData = await userModel.findById(userId);
  return userData?.role === "admin";
};

const normalizeOrderStatus = (status) => {
  if (status === "Awaiting Payment" || status === "pending") {
    return "Pending";
  }

  if (status === "Payment Cancelled" || status === "cancelled") {
    return "Cancelled";
  }

  if (status === "Out for delivery" || status === "Out for Delivery") {
    return "Food Processing";
  }

  return validOrderStatuses.has(status) ? status : "Pending";
};

const getOrderCreatedAt = (order) => order?.createdAt || order?.date || new Date();

const serializeOrder = (order) => {
  const plainOrder = typeof order?.toObject === "function" ? order.toObject() : order;
  const createdAt = getOrderCreatedAt(plainOrder);

  return {
    ...plainOrder,
    status: normalizeOrderStatus(plainOrder.status),
    createdAt: new Date(createdAt).toISOString(),
  };
};

const broadcastSavedOrder = (order) => {
  broadcastOrderUpdate(serializeOrder(order));
};

const reserveCouponForOrder = async ({ couponCode, subtotal, userId }) => {
  const normalizedCode = normalizeCouponCode(couponCode);
  if (!normalizedCode) {
    return { discountAmount: 0, couponSnapshot: null, couponId: null };
  }

  const validation = await validateCouponForUser({
    code: normalizedCode,
    subtotal,
    userId,
  });

  if (!validation.success) {
    return validation;
  }

  const coupon = validation.coupon;
  const reservedCoupon = await couponModel.findOneAndUpdate(
    {
      _id: coupon._id,
      active: true,
      expiryDate: { $gt: new Date() },
      minPurchaseAmount: { $lte: subtotal },
      usedBy: { $ne: String(userId) },
    },
    { $addToSet: { usedBy: String(userId) } },
    { new: true }
  );

  if (!reservedCoupon) {
    return {
      success: false,
      message: "This coupon was just used in another checkout",
    };
  }

  const discountAmount = calculateCouponDiscount(reservedCoupon, subtotal);

  return {
    success: true,
    couponId: reservedCoupon._id,
    discountAmount,
    couponSnapshot: {
      code: reservedCoupon.code,
      discountType: reservedCoupon.discountType,
      discountValue: reservedCoupon.discountValue,
      minPurchaseAmount: reservedCoupon.minPurchaseAmount,
      discountAmount,
    },
  };
};

// placing user order for frontend
const placeOrder = async (req, res) => {
  try {
    const userId = req.userId || req.body.userId;
    const normalizedItems = normalizeCartItems(req.body.items);
    const clientItems = Array.isArray(req.body.items) ? req.body.items : [];
    const clientItemById = new Map(
      clientItems.map((item) => [toPlainId(item?._id || item?.id), item])
    );

    if (!userId) {
      return res.json({ success: false, message: "Authentication failed" });
    }

    if (!normalizedItems.length) {
      return res.json({ success: false, message: "Cart is empty" });
    }

    if (!req.body.address || typeof req.body.address !== "object") {
      return res.json({ success: false, message: "Delivery address is required" });
    }

    const objectIds = normalizedItems
      .map((item) => item.foodId)
      .filter((id) => mongoose.Types.ObjectId.isValid(id));

    const foodDocs = objectIds.length
      ? await foodModel.find({ _id: { $in: objectIds } })
      : [];

    const foodById = new Map(
      foodDocs.map((food) => [toPlainId(food._id), food])
    );

    const validatedOrderItems = [];
    let subtotal = 0;

    for (const item of normalizedItems) {
      const food = foodById.get(item.foodId);

      if (food) {
        const linePrice = Number(food.price) * item.quantity;
        subtotal += linePrice;

        validatedOrderItems.push({
          _id: toPlainId(food._id),
          name: food.name,
          price: Number(food.price),
          image: food.image,
          quantity: item.quantity,
        });

        continue;
      }

      // Fallback support for locally mocked catalog items (e.g., ids like "m1")
      const clientItem = clientItemById.get(item.foodId);
      const clientName = clientItem?.name;
      const clientPrice = Number(clientItem?.price);
      const clientImage = clientItem?.image || "";

      if (
        typeof clientName !== "string" ||
        !clientName.trim() ||
        !Number.isFinite(clientPrice) ||
        clientPrice <= 0
      ) {
        return res.json({
          success: false,
          message: "Invalid item found in cart. Please refresh menu and try again",
        });
      }

      const normalizedName = clientName.trim().slice(0, 80);
      const normalizedPrice = Math.round(clientPrice);

      const linePrice = normalizedPrice * item.quantity;
      subtotal += linePrice;

      validatedOrderItems.push({
        _id: item.foodId,
        name: normalizedName,
        price: normalizedPrice,
        image: typeof clientImage === "string" ? clientImage : "",
        quantity: item.quantity,
      });
    }

    const deliveryAmount = subtotal > 0 ? deliveryFee : 0;
    const couponReservation = await reserveCouponForOrder({
      couponCode: req.body.couponCode,
      subtotal,
      userId,
    });

    if (couponReservation.success === false) {
      return res.json({
        success: false,
        message: couponReservation.message || "Coupon could not be applied",
      });
    }

    const discountAmount = couponReservation.discountAmount || 0;
    const amount = Math.max(subtotal + deliveryAmount - discountAmount, 0);

    const newOrder = new orderModel({
      userId,
      items: validatedOrderItems,
      subtotal,
      deliveryFee: deliveryAmount,
      discountAmount,
      coupon: couponReservation.couponSnapshot,
      amount,
      address: req.body.address,
      status: "Pending",
      payment: false,
      paymentStatus: "pending",
      paymentMethod: "pending",
    });

    try {
      await newOrder.save();
    } catch (error) {
      if (couponReservation.couponId) {
        await couponModel.findByIdAndUpdate(couponReservation.couponId, {
          $pull: { usedBy: String(userId) },
        });
      }

      throw error;
    }
    broadcastSavedOrder(newOrder);

    const session_url = `${frontend_url}/payment-gateway?orderId=${newOrder._id}`;

    return res.json({
      success: true,
      session_url,
      orderId: newOrder._id,
      amount,
    });
  } catch (error) {
    console.log(error);
    return res.json({
      success: false,
      message: "Unable to start payment session",
    });
  }
};

const getPaymentInfo = async (req, res) => {
  try {
    const userId = req.userId || req.body.userId;
    const { orderId } = req.body;

    if (!orderId) {
      return res.json({ success: false, message: "Order id is required" });
    }

    const order = await orderModel.findOne({ _id: orderId, userId });
    if (!order) {
      return res.json({ success: false, message: "Order not found" });
    }

    return res.json({
      success: true,
      data: {
        _id: order._id,
        amount: order.amount,
        status: normalizeOrderStatus(order.status),
        createdAt: new Date(getOrderCreatedAt(order)).toISOString(),
        payment: order.payment,
        paymentStatus: order.paymentStatus,
        paymentMethod: order.paymentMethod,
        items: order.items,
      },
    });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Unable to load payment info" });
  }
};

const verifyOrder = async (req, res) => {
  const {
    orderId,
    paymentMethod,
    transactionId,
    sessionId,
    paymentDetails,
    canceled,
  } = req.body;
  try {
    const userId = req.userId || req.body.userId;

    if (!orderId) {
      return res.json({ success: false, message: "Order id is required" });
    }

    const order = await orderModel.findOne({ _id: orderId, userId });
    if (!order) {
      return res.json({ success: false, message: "Order not found" });
    }

    if (String(canceled) === "true") {
      const updatedOrder = await orderModel.findByIdAndUpdate(
        orderId,
        {
          status: "Cancelled",
          paymentStatus: "cancelled",
        },
        { new: true, runValidators: true }
      );
      if (updatedOrder) {
        broadcastSavedOrder(updatedOrder);
      }
      if (order.coupon?.code && order.paymentStatus === "pending") {
        await couponModel.updateOne(
          { code: order.coupon.code },
          { $pull: { usedBy: String(userId) } }
        );
      }
      return res.json({ success: false, message: "Payment cancelled" });
    }

    if (order.paymentStatus === "paid" || order.paymentStatus === "cash_on_delivery") {
      return res.json({ success: true, message: "Order already confirmed" });
    }

    const resolvedMethodInput = paymentMethod || (sessionId ? "card" : "");

    const normalizedPaymentMethod = String(resolvedMethodInput)
      .trim()
      .toLowerCase();

    if (!supportedPaymentMethods.has(normalizedPaymentMethod)) {
      return res.json({ success: false, message: "Please select a valid payment method" });
    }

    const resolvedReference =
      typeof transactionId === "string" && transactionId.trim()
        ? transactionId.trim().slice(0, 80)
        : typeof sessionId === "string" && sessionId.trim()
          ? sessionId.trim().slice(0, 80)
        : buildPaymentReference(normalizedPaymentMethod);

    const resolvedPaymentStatus =
      normalizedPaymentMethod === "cash" ? "cash_on_delivery" : "paid";

    const updatedOrder = await orderModel.findByIdAndUpdate(
      orderId,
      {
        payment: onlinePaymentMethods.has(normalizedPaymentMethod),
        paymentStatus: resolvedPaymentStatus,
        paymentMethod: normalizedPaymentMethod,
        paymentReference: resolvedReference,
        paymentMeta: sanitizePaymentDetails(paymentDetails),
        status: "Food Processing",
      },
      { new: true, runValidators: true }
    );
    if (updatedOrder) {
      broadcastSavedOrder(updatedOrder);
    }
    await userModel.findByIdAndUpdate(userId, { cartData: {} });

    const successMessage =
      normalizedPaymentMethod === "cash"
        ? "Cash on delivery confirmed"
        : "Payment successful";

    return res.json({ success: true, message: successMessage });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Unable to verify payment" });
  }
};

const cancelOrder = async (req, res) => {
  try {
    const userId = req.userId || req.body.userId;
    const { orderId } = req.body;

    if (!orderId) {
      return res.status(400).json({ success: false, message: "Order id is required" });
    }

    const order = await orderModel.findOne({ _id: orderId, userId });
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found" });
    }

    const currentStatus = normalizeOrderStatus(order.status);
    if (currentStatus === "Cancelled") {
      return res.status(200).json({
        success: true,
        message: "Order already cancelled",
        data: serializeOrder(order),
      });
    }

    if (currentStatus === "Delivered") {
      return res.status(400).json({
        success: false,
        message: "Delivered orders cannot be cancelled",
      });
    }

    const createdAt = new Date(getOrderCreatedAt(order)).getTime();
    if (!Number.isFinite(createdAt) || Date.now() - createdAt >= cancelWindowMs) {
      return res.status(400).json({
        success: false,
        message: "Order can only be cancelled within 10 minutes",
      });
    }

    order.status = "Cancelled";
    if (order.coupon?.code && order.paymentStatus === "pending") {
      await couponModel.updateOne(
        { code: order.coupon.code },
        { $pull: { usedBy: String(userId) } }
      );
    }
    await order.save();

    const serializedOrder = serializeOrder(order);
    broadcastOrderUpdate(serializedOrder);

    return res.status(200).json({
      success: true,
      message: "Order cancelled successfully",
      data: serializedOrder,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ success: false, message: "Unable to cancel order" });
  }
};

// user orders for frontend
const userOrders = async (req, res) => {
  try {
    const userId = req.userId || req.body.userId;
    const orders = await orderModel.find({ userId }).sort({ createdAt: -1, date: -1 });
    return res.json({ success: true, data: orders.map(serializeOrder) });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Error" });
  }
};

// Listing orders for admin pannel
const listOrders = async (req, res) => {
  try {
    const userId = req.userId || req.body.userId;
    const isAdmin = await isAdminUser(userId);

    if (!isAdmin) {
      return res.json({ success: false, message: "You are not admin" });
    }

    const orders = await orderModel.find({}).sort({ createdAt: -1, date: -1 });
    return res.json({ success: true, data: orders.map(serializeOrder) });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Error" });
  }
};

// api for updating status
const updateStatus = async (req, res) => {
  try {
    const userId = req.userId || req.body.userId;
    const isAdmin = await isAdminUser(userId);
    const { orderId, status } = req.body;

    if (!isAdmin) {
      return res.json({ success: false, message: "You are not an admin" });
    }

    if (!orderId || !status) {
      return res.json({ success: false, message: "Order id and status are required" });
    }

    if (!adminManagedStatuses.has(status)) {
      return res.json({ success: false, message: "Please select a valid order status" });
    }

    const order = await orderModel.findById(orderId);
    if (!order) {
      return res.json({ success: false, message: "Order not found" });
    }

    if (normalizeOrderStatus(order.status) === "Cancelled") {
      return res.json({ success: false, message: "Cancelled orders cannot be updated" });
    }

    order.status = status;
    await order.save();
    broadcastSavedOrder(order);

    return res.json({ success: true, message: "Status Updated Successfully" });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Error" });
  }
};

const streamOrderEvents = async (req, res) => {
  try {
    const bearerToken = req.headers.authorization?.startsWith("Bearer ")
      ? req.headers.authorization.slice(7)
      : undefined;
    const token = req.query.token || req.headers.token || bearerToken;

    if (!token) {
      return res.status(401).json({ success: false, message: "Authentication token missing" });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: "JWT_SECRET is not configured in backend/.env",
      });
    }

    const tokenDecode = jwt.verify(token, process.env.JWT_SECRET);
    const isAdmin = await isAdminUser(tokenDecode.id);

    if (!isAdmin) {
      return res.status(403).json({ success: false, message: "You are not admin" });
    }

    addOrderEventClient(req, res);
  } catch (error) {
    console.log(error);
    return res.status(401).json({ success: false, message: "Invalid session. Please login again." });
  }
};

export {
  cancelOrder,
  placeOrder,
  getPaymentInfo,
  verifyOrder,
  userOrders,
  listOrders,
  streamOrderEvents,
  updateStatus,
};
