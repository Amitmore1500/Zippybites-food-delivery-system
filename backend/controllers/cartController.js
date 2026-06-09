import userModel from "../models/userModel.js";
import foodModel from "../models/foodModel.js";
import mongoose from "mongoose";

const validateFoodItem = async (itemId) => {
  if (!mongoose.Types.ObjectId.isValid(itemId)) {
    return false;
  }

  const food = await foodModel.exists({ _id: itemId });
  return Boolean(food);
};

// add items to user cart
const addToCart = async (req, res) => {
  try {
    const userId = req.userId || req.body.userId;
    const { itemId } = req.body;

    if (!itemId) {
      return res.json({ success: false, message: "Item id is required" });
    }

    if (!(await validateFoodItem(itemId))) {
      return res.json({ success: false, message: "Food item not found" });
    }

    const userData = await userModel.findById(userId);
    if (!userData) {
      return res.json({ success: false, message: "User not found" });
    }

    const cartData = { ...(userData.cartData || {}) };
    if (!cartData[itemId]) {
      cartData[itemId] = 1;
    } else {
      cartData[itemId] += 1;
    }

    await userModel.findByIdAndUpdate(userId, { cartData });
    return res.json({ success: true, message: "Added to Cart" });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Error" });
  }
};

// remove from cart
const removeFromCart = async (req, res) => {
  try {
    const userId = req.userId || req.body.userId;
    const { itemId } = req.body;

    if (!itemId) {
      return res.json({ success: false, message: "Item id is required" });
    }

    if (!(await validateFoodItem(itemId))) {
      return res.json({ success: false, message: "Food item not found" });
    }

    const userData = await userModel.findById(userId);
    if (!userData) {
      return res.json({ success: false, message: "User not found" });
    }

    const cartData = { ...(userData.cartData || {}) };
    if (!cartData[itemId]) {
      return res.json({ success: true, message: "Item not present in cart" });
    }

    if (cartData[itemId] > 1) {
      cartData[itemId] -= 1;
    } else {
      delete cartData[itemId];
    }

    await userModel.findByIdAndUpdate(userId, { cartData });
    return res.json({ success: true, message: "Removed from Cart" });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Error" });
  }
};

// fetch user cart data
const getCart = async (req, res) => {
  try {
    const userId = req.userId || req.body.userId;
    const userData = await userModel.findById(userId);

    if (!userData) {
      return res.json({ success: false, message: "User not found" });
    }

    const cartData = userData.cartData || {};
    return res.json({ success: true, cartData });
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Error" });
  }
};

export { addToCart, removeFromCart, getCart };
