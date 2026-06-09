import foodModel from "../models/foodModel.js";
import userModel from "../models/userModel.js";
import mongoose from "mongoose";
import fs from "fs";

// add food items

const addFood = async (req, res) => {
  try {
    const userId = req.userId || req.body.userId;
    const userData = await userModel.findById(userId);
    if (userData && userData.role === "admin") {
      if (!req.file?.filename) {
        return res.json({ success: false, message: "Food image is required" });
      }

      const price = Number(req.body.price);
      if (!Number.isFinite(price) || price <= 0) {
        return res.json({ success: false, message: "Valid price is required" });
      }

      const food = new foodModel({
        name: req.body.name,
        description: req.body.description,
        price,
        category: req.body.category,
        image: req.file.filename,
      });

      await food.save();
      return res.json({ success: true, message: "Food Added" });
    } else {
      return res.json({ success: false, message: "You are not admin" });
    }
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Error" });
  }
};

// all foods
const listFood = async (req, res) => {
  try {
    const foods = await foodModel.find({});
    res.json({ success: true, data: foods });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: "Error" });
  }
};

// remove food item
const removeFood = async (req, res) => {
  try {
    const userId = req.userId || req.body.userId;
    const userData = await userModel.findById(userId);
    if (userData && userData.role === "admin") {
      const foodId = req.body.id;
      if (!mongoose.Types.ObjectId.isValid(foodId)) {
        return res.json({ success: false, message: "Food id is required" });
      }

      const food = await foodModel.findById(foodId);
      if (!food) {
        return res.json({ success: false, message: "Food item not found" });
      }

      if (food.image && !food.image.startsWith("http")) {
        try {
          await fs.promises.unlink(`uploads/${food.image}`);
        } catch (fileError) {
          if (fileError.code !== "ENOENT") {
            console.log(fileError);
          }
        }
      }

      await foodModel.findByIdAndDelete(foodId);
      return res.json({ success: true, message: "Food Removed" });
    } else {
      return res.json({ success: false, message: "You are not admin" });
    }
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Error" });
  }
};

// update food item
const updateFood = async (req, res) => {
  try {
    const userId = req.userId || req.body.userId;
    const userData = await userModel.findById(userId);
    if (userData && userData.role === "admin") {
      const foodId = req.body.id;
      if (!mongoose.Types.ObjectId.isValid(foodId)) {
        return res.json({ success: false, message: "Food id is required" });
      }

      const food = await foodModel.findById(foodId);
      if (!food) {
        return res.json({ success: false, message: "Food item not found" });
      }

      const price = Number(req.body.price);
      if (!Number.isFinite(price) || price <= 0) {
        return res.json({ success: false, message: "Valid price is required" });
      }

      const updatedFood = {
        name: req.body.name,
        description: req.body.description || food.description,
        price,
        category: req.body.category,
        image: food.image,
      };

      if (req.file?.filename) {
        if (food.image && !food.image.startsWith("http")) {
          try {
            await fs.promises.unlink(`uploads/${food.image}`);
          } catch (fileError) {
            if (fileError.code !== "ENOENT") {
              console.log(fileError);
            }
          }
        }

        updatedFood.image = req.file.filename;
      }

      await foodModel.findByIdAndUpdate(foodId, updatedFood);
      return res.json({ success: true, message: "Food Updated" });
    } else {
      return res.json({ success: false, message: "You are not admin" });
    }
  } catch (error) {
    console.log(error);
    return res.json({ success: false, message: "Error" });
  }
};

export { addFood, listFood, removeFood, updateFood };
