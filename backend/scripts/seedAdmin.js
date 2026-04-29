import bcrypt from "bcrypt";
import "dotenv/config";
import mongoose from "mongoose";
import validator from "validator";
import userModel from "../models/userModel.js";

const getArgValue = (flag) => {
  const flagIndex = process.argv.indexOf(flag);
  return flagIndex > -1 ? process.argv[flagIndex + 1] : undefined;
};

const adminName =
  getArgValue("--name") || process.env.ADMIN_NAME || "Admin";
const adminEmail = getArgValue("--email") || process.env.ADMIN_EMAIL;
const adminPassword =
  getArgValue("--password") || process.env.ADMIN_PASSWORD;

const validateInput = () => {
  if (!process.env.MONGO_URL) {
    throw new Error("MONGO_URL is missing in backend/.env");
  }

  if (!adminEmail || !validator.isEmail(adminEmail)) {
    throw new Error(
      "A valid admin email is required. Pass --email or set ADMIN_EMAIL."
    );
  }

  if (!adminPassword || adminPassword.length < 8) {
    throw new Error(
      "An admin password with at least 8 characters is required. Pass --password or set ADMIN_PASSWORD."
    );
  }
};

const seedAdmin = async () => {
  validateInput();

  await mongoose.connect(process.env.MONGO_URL);
  console.log("DB Connected");

  const existingUser = await userModel.findOne({ email: adminEmail });

  if (existingUser) {
    existingUser.name = adminName;
    existingUser.password = await bcrypt.hash(
      adminPassword,
      await bcrypt.genSalt(Number(process.env.SALT) || 10)
    );
    existingUser.role = "admin";
    await existingUser.save();

    console.log(`Updated existing user as admin: ${adminEmail}`);
    return;
  }

  const hashedPassword = await bcrypt.hash(
    adminPassword,
    await bcrypt.genSalt(Number(process.env.SALT) || 10)
  );

  await userModel.create({
    name: adminName,
    email: adminEmail,
    password: hashedPassword,
    role: "admin",
  });

  console.log(`Created admin user: ${adminEmail}`);
};

try {
  await seedAdmin();
  await mongoose.connection.close();
  console.log("Seed complete");
} catch (error) {
  console.error(error.message || error);
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
  process.exit(1);
}
