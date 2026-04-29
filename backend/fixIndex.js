import mongoose from "mongoose";
import 'dotenv/config';

async function fix() {
  await mongoose.connect(process.env.MONGO_URL);
  console.log("Connected to DB");
  try {
    await mongoose.connection.collection('orders').dropIndex('email_1');
    console.log("Successfully dropped 'email_1' index from 'orders' collection");
  } catch(e) {
    console.log("Error dropping index:", e.message);
  }
  process.exit();
}

fix();
