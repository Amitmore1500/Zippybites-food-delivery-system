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

const checkDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URL);
    const items = await foodModel.find({});
    
    const countByCategory = {};
    items.forEach(item => {
        countByCategory[item.category] = (countByCategory[item.category] || 0) + 1;
    });

    console.log("Total items:", items.length);
    console.log("Items per category:", countByCategory);
    console.log("Sample items:");
    console.log(items.slice(0, 3).map(i => i.name + " | " + i.image));

    mongoose.connection.close();
  } catch (error) {
    console.error(error);
    mongoose.connection.close();
  }
};

checkDB();
