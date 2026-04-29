import express from "express";
import authMiddleware from "../middleware/auth.js";
import {
	cancelOrder,
	getPaymentInfo,
	listOrders,
	placeOrder,
	streamOrderEvents,
	updateStatus,
	userOrders,
	verifyOrder,
} from "../controllers/orderController.js";

const orderRouter = express.Router();

orderRouter.get("/stream",streamOrderEvents);
orderRouter.post("/place",authMiddleware,placeOrder);
orderRouter.post("/payment-info",authMiddleware,getPaymentInfo);
orderRouter.post("/verify",authMiddleware,verifyOrder);
orderRouter.post("/cancel",authMiddleware,cancelOrder);
orderRouter.post("/status",authMiddleware,updateStatus);
orderRouter.post("/userorders",authMiddleware,userOrders);
orderRouter.get("/list",authMiddleware,listOrders);

export default orderRouter;
