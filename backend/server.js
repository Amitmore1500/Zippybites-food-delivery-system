import express from "express";
import cors from "cors";
import http from "http";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { connectDB } from "./config/db.js";
import foodRouter from "./routes/foodRoute.js";
import userRouter from "./routes/userRoute.js";
import "dotenv/config";
import cartRouter from "./routes/cartRoute.js";
import orderRouter from "./routes/orderRoute.js";
import couponRouter from "./routes/couponRoute.js";
import reviewRouter from "./routes/reviewRoute.js";
import { attachOrderWebSocketServer } from "./utils/orderEvents.js";

// app config
const app = express();
const server = http.createServer(app);
const port =process.env.PORT || 4000;
attachOrderWebSocketServer(server);

//middlewares
const allowedOrigins = (
  process.env.ALLOWED_ORIGINS ||
  `${process.env.FRONTEND_URL || "http://localhost:5173"},${process.env.ADMIN_URL || "http://localhost:5174"}`
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(express.json({ limit: "1mb" }));
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("Not allowed by CORS"));
    },
  })
);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many requests. Please try again later." },
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many requests. Please try again later." },
});

// DB connection
connectDB();

// api endpoints
app.use("/api/user", authLimiter, userRouter);
app.use("/api", apiLimiter);
app.use("/api/food", foodRouter);
app.use("/images", express.static("uploads"));
app.use("/api/cart", cartRouter);
app.use("/api/order", orderRouter);
app.use("/api/orders", orderRouter);
app.use("/api/coupon", couponRouter);
app.use("/api/review", reviewRouter);

app.get("/", (req, res) => {
  res.send("API Working");
});

app.use((error, req, res, next) => {
  if (!error) {
    next();
    return;
  }

  const message =
    error.message === "Not allowed by CORS"
      ? "Origin is not allowed"
      : error.message || "Server error";

  const statusCode =
    error.message === "Not allowed by CORS" ||
    message.includes("Only JPG") ||
    error.code === "LIMIT_FILE_SIZE"
      ? 400
      : 500;

  res.status(statusCode).json({ success: false, message });
});

server.listen(port, () => {
  console.log(`Server Started on port: ${port}`);
});
