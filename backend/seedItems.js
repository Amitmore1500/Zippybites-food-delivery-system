import mongoose from "mongoose";
import "dotenv/config";

const foodSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String, required: true },
  price: { type: Number, required: true },
  image: { type: String, required: true },
  category: { type: String, required: true },
});

// Avoid schema overwrite if it exists
const foodModel = mongoose.models.food || mongoose.model("food", foodSchema);

const categories = {
  "Salad": ["Caesar Salad", "Greek Salad", "Cobb Salad", "Waldorf Salad", "Nicoise Salad", "Caprese Salad", "Spinach Salad", "Fattoush", "Tabbouleh", "Quinoa Salad"],
  "Rolls": ["Spring Rolls", "Egg Rolls", "Kathi Roll", "Paneer Wrap", "Chicken Shawarma", "Sushi Roll", "Vegetable Maki", "Burrito Roll", "Summer Rolls", "Cinnamon Rolls"],
  "Deserts": ["Tiramisu", "Cheesecake", "Chocolate Mousse", "Panna Cotta", "Macarons", "Creme Brulee", "Baklava", "Gelato", "Fruit Tart", "Brownie Sundae"],
  "Sandwich": ["Club Sandwich", "BLT", "Grilled Cheese", "Reuben Sandwich", "Cuban Sandwich", "Tuna Salad Sandwich", "Chicken Salad Sandwich", "Egg Salad Sandwich", "Philly Cheesesteak", "French Dip"],
  "Cake": ["Chocolate Cake", "Red Velvet Cake", "Carrot Cake", "Lemon Drizzle", "Black Forest", "Strawberry Shortcake", "Sponge Cake", "Coffee Cake", "Pound Cake", "Marble Cake"],
  "Pure Veg": ["Palak Paneer", "Aloo Gobi", "Chana Masala", "Dal Makhani", "Baingan Bharta", "Bhindi Masala", "Mix Veg Curry", "Malai Kofta", "Rajma Chawal", "Vegetable Korma"],
  "Pasta": ["Spaghetti Bolognese", "Fettuccine Alfredo", "Penne Arrabbiata", "Macaroni Cheese", "Linguine Vongole", "Pasta Primavera", "Ravioli", "Lasagna", "Carbonara", "Pesto Pasta"],
  "Noodles": ["Pad Thai", "Chow Mein", "Ramen Noodles", "Udon Noodle Soup", "Soba Noodles", "Singapore Noodles", "Hakka Noodles", "Lo Mein", "Dan Dan Noodles", "Pho"]
};

const seedDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URL);
    console.log("Connected to DB");

    const itemsToInsert = [];
    
    for (const [category, names] of Object.entries(categories)) {
      names.forEach((name) => {
        itemsToInsert.push({
          name: name,
          description: `Delicious and freshly prepared ${name.toLowerCase()} ordered straight to your door.`,
          price: Math.floor(Math.random() * (400 - 150 + 1)) + 150, // 150 to 400
          image: `https://placehold.co/400x300/fff7ed/ea580c?text=${encodeURIComponent(name)}`,
          category: category
        });
      });
    }

    await foodModel.insertMany(itemsToInsert);
    console.log(`Successfully inserted ${itemsToInsert.length} items.`);

    mongoose.connection.close();
  } catch (error) {
    console.error("Error inserting data:", error);
    mongoose.connection.close();
  }
};

seedDB();
