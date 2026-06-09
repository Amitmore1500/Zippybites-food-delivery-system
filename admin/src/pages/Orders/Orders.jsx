import "./Orders.css";
import { useCallback, useContext, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { assets } from "../../assets/assets";
import { StoreContext } from "../../context/StoreContext";
import { useNavigate } from "react-router-dom";

const statusOptions = ["Pending", "Food Processing", "Out For Delivery", "Delivered"];

const normalizeStatus = (status) => {
  if (status === "Awaiting Payment" || status === "pending") {
    return "Pending";
  }

  if (status === "Payment Cancelled" || status === "cancelled") {
    return "Cancelled";
  }

  if (
    status === "Out for delivery" ||
    status === "Out for Delivery" ||
    status === "Out For Delivery"
  ) {
    return "Out For Delivery";
  }

  return status;
};

const getStatusClass = (status) => {
  const normalizedStatus = normalizeStatus(status);

  if (normalizedStatus === "Food Processing") {
    return "status-processing";
  }

  if (normalizedStatus === "Out For Delivery") {
    return "status-processing";
  }

  if (normalizedStatus === "Pending") {
    return "status-pending";
  }

  if (normalizedStatus === "Delivered") {
    return "status-delivered";
  }

  if (normalizedStatus === "Cancelled") {
    return "status-cancelled";
  }

  return "status-default";
};

const formatOrderId = (id) => {
  if (!id) {
    return "#0000";
  }

  return `#${id.slice(-4).toUpperCase()}`;
};

const formatOrderDate = (date) => {
  if (!date) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
};

const normalizeOrderForAdmin = (order) => ({
  ...order,
  status: normalizeStatus(order.status),
});

const sortOrdersByCreatedAt = (orders) =>
  [...orders].sort(
    (firstOrder, secondOrder) =>
      new Date(secondOrder.createdAt || secondOrder.date).getTime() -
      new Date(firstOrder.createdAt || firstOrder.date).getTime()
  );

const Orders = ({ url }) => {
  const navigate = useNavigate();
  const { token, admin } = useContext(StoreContext);
  const [orders, setOrders] = useState([]);

  const fetchAllOrder = useCallback(async () => {
    const response = await axios.get(url + "/api/order/list", {
      headers: { token },
    });
    if (response.data.success) {
      setOrders(response.data.data.map(normalizeOrderForAdmin));
    }
  }, [token, url]);

  const statusHandler = async (event, orderId) => {
    const response = await axios.post(
      url + "/api/order/status",
      {
        orderId,
        status: event.target.value,
      },
      { headers: { token } }
    );
    if (response.data.success) {
      toast.success(response.data.message);
      await fetchAllOrder();
    } else {
      toast.error(response.data.message);
    }
  };

  useEffect(() => {
    if (!token || !admin) {
      toast.error("Please Login First");
      navigate("/");
      return;
    }

    fetchAllOrder();
  }, [admin, fetchAllOrder, navigate, token]);

  useEffect(() => {
    if (!token || !admin || typeof WebSocket === "undefined") {
      return undefined;
    }

    const streamUrl = new URL("/api/orders/stream", url);
    streamUrl.protocol = streamUrl.protocol === "https:" ? "wss:" : "ws:";
    streamUrl.searchParams.set("token", token);

    const orderSocket = new WebSocket(streamUrl.toString());

    orderSocket.addEventListener("message", (event) => {
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }

      if (message.event !== "order-update") {
        return;
      }

      const updatedOrder = normalizeOrderForAdmin(message.data);

      setOrders((currentOrders) => {
        const existingOrder = currentOrders.some(
          (order) => order._id === updatedOrder._id
        );

        const nextOrders = existingOrder
          ? currentOrders.map((order) =>
              order._id === updatedOrder._id ? { ...order, ...updatedOrder } : order
            )
          : [updatedOrder, ...currentOrders];

        return sortOrdersByCreatedAt(nextOrders);
      });
    });

    return () => orderSocket.close();
  }, [admin, token, url]);

  return (
    <div className="order add">
      <h3>Order Page</h3>
      <div className="order-list">
        {orders.map((order) => {
          const currentStatus = normalizeStatus(order.status);
          const statusClass = getStatusClass(order.status);
          const isCancelled = currentStatus === "Cancelled";

          return (
            <div key={order._id} className="order-item">
              <div className="order-card-header">
                <p className="order-id">Order ID {formatOrderId(order._id)}</p>
                <p className="order-date">{formatOrderDate(order.createdAt || order.date)}</p>
              </div>

              <div className="order-card-body">
                <img className="order-parcel-img" src={assets.parcel_icon} alt="Order parcel" />

                <div className="order-info">
                  <p className="order-item-food">
                    {order.items.map((item, index) => {
                      if (index === order.items.length - 1) {
                        return item.name + " x " + item.quantity;
                      } else {
                        return item.name + " x " + item.quantity + ", ";
                      }
                    })}
                  </p>

                  <div className="order-customer">
                    <p className="order-item-name">
                      {order.address.firstName + " " + order.address.lastName}
                    </p>
                    <div className="order-item-address">
                      <p>{order.address.street + ","}</p>
                      <p>
                        {order.address.city +
                          ", " +
                          order.address.state +
                          ", " +
                          order.address.country +
                          ", " +
                          order.address.zipcode}
                      </p>
                    </div>
                    <p className="order-item-phone">{order.address.phone}</p>
                  </div>
                </div>

                <div className="order-summary">
                  <p className="order-items-count">Items: {order.items.length}</p>
                  <p className="order-total">Rs. {order.amount}</p>
                  {isCancelled ? (
                    <span className="order-status-badge status-cancelled">
                      Cancelled by User
                    </span>
                  ) : (
                    <select
                      className={`order-status-select ${statusClass}`}
                      onChange={(event) => statusHandler(event, order._id)}
                      value={currentStatus}
                    >
                      {statusOptions.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Orders;
