import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import "./MyOrders.css";
import { StoreContext } from "../../context/StoreContext";
import axios from "axios";
import { toast } from "react-toastify";
import { assets } from "../../assets/frontend_assets/assets";
import { printInvoice } from "../../utils/printInvoice";
import OrderTrackingModal from "../../components/OrderTrackingModal/OrderTrackingModal";

const cancelWindowMs = 10 * 60 * 1000;

const canCancel = (orderTimestamp, currentTime = Date.now()) => {
  const createdAt = new Date(orderTimestamp).getTime();

  if (!Number.isFinite(createdAt)) {
    return false;
  }

  return currentTime - createdAt < cancelWindowMs;
};

const MyOrders = () => {
  const location = useLocation();
  const { url, token } = useContext(StoreContext);
  const [data, setData] = useState([]);
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [cancelingOrderId, setCancelingOrderId] = useState("");
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [trackingOrder, setTrackingOrder] = useState(null);
  const invoiceOrderId = location.state?.invoiceOrderId;

  const getPaymentLabel = (order) => {
    if (order.status === "Cancelled") {
      return "Order Cancelled";
    }

    if (order.paymentStatus === "paid") {
      const method = order.paymentMethod ? order.paymentMethod.toUpperCase() : "ONLINE";
      return `Paid via ${method}`;
    }

    if (order.paymentStatus === "cash_on_delivery") {
      return "Cash on Delivery";
    }

    if (order.paymentStatus === "cancelled") {
      return "Payment Cancelled";
    }

    return "Payment Pending";
  };

  const confirmedOrder = useMemo(
    () => data.find((order) => order._id === invoiceOrderId),
    [data, invoiceOrderId]
  );

  const handlePrintInvoice = (order) => {
    printInvoice(order, assets.zippybites_logo);
  };

  const handleTrackingOrderUpdate = useCallback((updatedOrder) => {
    setData((orders) =>
      orders.map((order) =>
        order._id === updatedOrder._id ? { ...order, ...updatedOrder } : order
      )
    );
    setTrackingOrder((currentOrder) =>
      currentOrder?._id === updatedOrder._id
        ? { ...currentOrder, ...updatedOrder }
        : currentOrder
    );
  }, []);

  const submitReview = async (event) => {
    event.preventDefault();

    if (!confirmedOrder?._id) {
      toast.error("Order reference not found");
      return;
    }

    if (reviewRating < 1) {
      toast.error("Please select a star rating");
      return;
    }

    if (reviewComment.trim().length < 3) {
      toast.error("Please write a short review");
      return;
    }

    try {
      setReviewSubmitting(true);
      const response = await axios.post(
        `${url}/api/review/submit`,
        {
          orderId: confirmedOrder._id,
          rating: reviewRating,
          comment: reviewComment,
        },
        { headers: { token } }
      );

      if (response.data.success) {
        setReviewSubmitted(true);
        setReviewComment("");
        setReviewRating(0);
        toast.success(response.data.message);
      } else {
        toast.error(response.data.message || "Unable to submit review");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to submit review");
    } finally {
      setReviewSubmitting(false);
    }
  };

  const isOrderCancellable = (order) =>
    order.status !== "Cancelled" &&
    order.status !== "Delivered" &&
    canCancel(order.createdAt || order.date, currentTime);

  const fetchOrders = async () => {
    const response = await axios.post(
      url + "/api/order/userorders",
      {},
      { headers: { token } }
    );
    if (response.data.success) {
      setData(response.data.data);
    }
  };

  const handleCancelOrder = async (orderId) => {
    try {
      setCancelingOrderId(orderId);
      const response = await axios.post(
        url + "/api/orders/cancel",
        { orderId },
        { headers: { token } }
      );

      if (response.data.success) {
        toast.success(response.data.message || "Order cancelled successfully");
        const updatedOrder = response.data.data;
        setData((orders) =>
          orders.map((order) =>
            order._id === orderId ? { ...order, ...updatedOrder } : order
          )
        );
      } else {
        toast.error(response.data.message || "Unable to cancel order");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to cancel order");
    } finally {
      setCancelingOrderId("");
    }
  };

  useEffect(() => {
    if (token) {
      fetchOrders();
    }
  }, [token]);

  useEffect(() => {
    const intervalId = setInterval(() => setCurrentTime(Date.now()), 30000);
    return () => clearInterval(intervalId);
  }, []);

  return (
    <div className="my-orders">
      <h2>Orders</h2>

      {confirmedOrder && (
        <div className="invoice-success-card">
          <div>
            <p className="invoice-success-title">Order placed successfully</p>
            <p>Your Zippybites invoice is ready for printing or saving as PDF.</p>
          </div>
          <button type="button" onClick={() => handlePrintInvoice(confirmedOrder)}>
            Print Invoice
          </button>
        </div>
      )}

      {confirmedOrder && (
        <div className="review-success-card">
          {reviewSubmitted ? (
            <div className="review-thank-you">
              <p>Thank you!</p>
              <span>Your review is under moderation.</span>
            </div>
          ) : (
            <form onSubmit={submitReview}>
              <div className="review-card-heading">
                <div>
                  <p>Rate Your Experience</p>
                  <span>Tell us how your Zippybites order felt.</span>
                </div>
                <div className="review-stars" aria-label="Select rating">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className={star <= reviewRating ? "active" : ""}
                      onClick={() => setReviewRating(star)}
                      aria-label={`${star} star${star > 1 ? "s" : ""}`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                value={reviewComment}
                onChange={(event) => setReviewComment(event.target.value)}
                placeholder="Share your review"
                maxLength="600"
                required
              ></textarea>
              <button type="submit" disabled={reviewSubmitting}>
                {reviewSubmitting ? "Submitting..." : "Submit Review"}
              </button>
            </form>
          )}
        </div>
      )}

      <div className="container">
        {data.map((order) => {
          const showCancelButton = isOrderCancellable(order);

          return (
            <div key={order._id} className="my-orders-order">
              <img src={assets.parcel_icon} alt="" />
              <p>
                {order.items.map((item, index) => {
                  if (index === order.items.length - 1) {
                    return item.name + " X " + item.quantity;
                  } else {
                    return item.name + " X " + item.quantity + ",";
                  }
                })}
              </p>
              <p>Rs. {order.amount}.00</p>
              <p>items: {order.items.length}</p>
              <p>
                <span>&#x25cf;</span>
                <b> {order.status}</b>
              </p>
              <p className="payment-mode">{getPaymentLabel(order)}</p>
              <div className="order-actions">
                <button type="button" onClick={() => setTrackingOrder(order)}>
                  Track Order
                </button>
                {showCancelButton && (
                  <button
                    type="button"
                    className="cancel-order-btn"
                    disabled={cancelingOrderId === order._id}
                    onClick={() => handleCancelOrder(order._id)}
                  >
                    {cancelingOrderId === order._id ? "Cancelling..." : "Cancel Order"}
                  </button>
                )}
                <button
                  type="button"
                  className="print-invoice-btn"
                  onClick={() => handlePrintInvoice(order)}
                >
                  Print Invoice
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <OrderTrackingModal
        isOpen={Boolean(trackingOrder)}
        order={trackingOrder}
        token={token}
        url={url}
        onClose={() => setTrackingOrder(null)}
        onOrderUpdate={handleTrackingOrderUpdate}
      />
    </div>
  );
};

export default MyOrders;
