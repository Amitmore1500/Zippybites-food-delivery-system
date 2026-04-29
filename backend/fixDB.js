import mongoose from "mongoose";
import "dotenv/config";

const foodSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String, required: true },
  price: { type: Number, required: true },
  image: { type: String, required: true },
  category: { type: String, required: true },
});

const foodModel = mongoose.models.food || mongoose.model("food", foodSchema);

const categoryImages = {
  "Salad": ["food_1.png", "food_2.png", "food_3.png", "food_4.png"],
  "Rolls": ["food_5.png", "food_6.png", "food_7.png", "food_8.png"],
  "Deserts": ["food_9.png", "food_10.png", "food_11.png", "food_12.png"],
  "Sandwich": ["food_13.png", "food_14.png", "food_15.png", "food_16.png"],
  "Cake": ["food_17.png", "food_18.png", "food_19.png", "food_20.png"],
  "Pure Veg": ["food_21.png", "food_22.png", "food_23.png", "food_24.png"],
  "Pasta": ["food_25.png", "food_26.png", "food_27.png", "food_28.png"],
  "Noodles": ["food_29.png", "food_30.png", "food_31.png", "food_32.png"],
};

const fixDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URL);

    // Get all items
    const items = await foodModel.find({});
    
    const countByCategory = {};
    for (let item of items) {
      const cat = item.category;
      countByCategory[cat] = (countByCategory[cat] || 0) + 1;
      
      // If a category has more than 15 items, we delete the excess
      if (countByCategory[cat] > 15) {
        await foodModel.findByIdAndDelete(item._id);
        console.log(`Deleted excess item from ${cat}: ${item.name}`);
        continue; // skip updating this item
      }
      
      // Update image to realistic local image
      const imagesList = categoryImages[cat];
      if (imagesList) {
        // We deterministically pick an image from the list
        const imageIndex = countByCategory[cat] % imagesList.length;
        const newImage = imagesList[imageIndex];
        
        await foodModel.findByIdAndUpdate(item._id, { image: newImage });
      }
    }

    console.log("Database updated successfully with realistic images.");
    mongoose.connection.close();
  } catch (error) {
    console.error(error);
    mongoose.connection.close();
  }
};

fixDB();
