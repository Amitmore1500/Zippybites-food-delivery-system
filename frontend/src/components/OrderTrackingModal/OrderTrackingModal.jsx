import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { AnimatePresence, motion } from "framer-motion";
import { Bike, ChefHat, Home, Radio, X } from "lucide-react";
import "./OrderTrackingModal.css";

const steps = [
  { label: "Preparing", Icon: ChefHat },
  { label: "Out For Delivery", Icon: Bike },
  { label: "Delivered", Icon: Home },
];

const normalizeStatus = (status = "") => status.trim().toLowerCase();

const getActiveStep = (status) => {
  const normalizedStatus = normalizeStatus(status);

  if (normalizedStatus === "delivered") {
    return 2;
  }

  if (
    normalizedStatus === "out for delivery" ||
    normalizedStatus === "out-for-delivery"
  ) {
    return 1;
  }

  return 0;
};

const getDisplayStatus = (status) => {
  const normalizedStatus = normalizeStatus(status);

  if (normalizedStatus === "delivered") {
    return "Delivered";
  }

  if (
    normalizedStatus === "out for delivery" ||
    normalizedStatus === "out-for-delivery"
  ) {
    return "Out For Delivery";
  }

  return "Preparing";
};

const formatOrderId = (orderId) => `#${String(orderId || "").slice(-7).toUpperCase()}`;

const StatusProgress = ({ status }) => {
  const activeStep = getActiveStep(status);
  const progressWidth = activeStep === 0 ? "0%" : activeStep === 1 ? "50%" : "100%";

  return (
    <div className="tracking-progress" aria-label={`Order status: ${getDisplayStatus(status)}`}>
      <div className="tracking-progress-line">
        <motion.span
          initial={false}
          animate={{ width: progressWidth }}
          transition={{ duration: 0.45, ease: "easeOut" }}
        />
      </div>

      <div className="tracking-steps">
        {steps.map(({ label, Icon }, index) => {
          const isCompleted = index < activeStep;
          const isCurrent = index === activeStep;
          const isActive = index <= activeStep;

          return (
            <div
              key={label}
              className={[
                "tracking-step",
                isActive ? "tracking-step-active" : "",
                isCompleted ? "tracking-step-complete" : "",
                isCurrent ? "tracking-step-current" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <div className="tracking-step-icon">
                <Icon size={24} strokeWidth={2.2} />
              </div>
              <p>{label}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const OrderTrackingModal = ({ isOpen, order, token, url, onClose, onOrderUpdate }) => {
  const [liveOrder, setLiveOrder] = useState(order);
  const [isPolling, setIsPolling] = useState(false);
  const [pollError, setPollError] = useState("");
  const orderId = order?._id;

  const displayedOrder = liveOrder || order;
  const displayStatus = useMemo(
    () => getDisplayStatus(displayedOrder?.status),
    [displayedOrder?.status]
  );

  useEffect(() => {
    setLiveOrder(order);
    setPollError("");
  }, [order]);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !orderId || !token) {
      return undefined;
    }

    let isMounted = true;
    const controller = new AbortController();

    const fetchLatestStatus = async () => {
      try {
        setIsPolling(true);
        const response = await axios.post(
          `${url}/api/order/userorders`,
          {},
          { headers: { token }, signal: controller.signal }
        );

        if (!isMounted) {
          return;
        }

        if (response.data.success) {
          const latestOrder = response.data.data.find(
            (userOrder) => userOrder._id === orderId
          );

          if (latestOrder) {
            setLiveOrder(latestOrder);
            onOrderUpdate(latestOrder);
            setPollError("");
          }
        } else {
          setPollError(response.data.message || "Unable to refresh order status");
        }
      } catch (error) {
        if (!axios.isCancel(error) && isMounted) {
          setPollError(error.response?.data?.message || "Unable to refresh order status");
        }
      } finally {
        if (isMounted) {
          setIsPolling(false);
        }
      }
    };

    fetchLatestStatus();
    const intervalId = setInterval(fetchLatestStatus, 4000);

    return () => {
      isMounted = false;
      controller.abort();
      clearInterval(intervalId);
    };
  }, [isOpen, onOrderUpdate, orderId, token, url]);

  return (
    <AnimatePresence>
      {isOpen && displayedOrder && (
        <motion.div
          className="tracking-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onMouseDown={onClose}
        >
          <motion.div
            className="tracking-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tracking-modal-title"
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 18 }}
            transition={{ duration: 0.24, ease: "easeOut" }}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="tracking-close"
              onClick={onClose}
              aria-label="Close tracking modal"
            >
              <X size={20} />
            </button>

            <div className="tracking-header">
              <div>
                <h3 id="tracking-modal-title">Tracking Order</h3>
                <p>ID: {formatOrderId(displayedOrder._id)}</p>
              </div>
              <span>{displayStatus}</span>
            </div>

            <StatusProgress status={displayedOrder.status} />

            {pollError && <p className="tracking-error">{pollError}</p>}

            <div className="tracking-footer">
              <div>
                <span className="tracking-live-dot"></span>
                <p>Live updating every 4s</p>
              </div>
              {isPolling && <Radio size={18} className="tracking-radio" />}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default OrderTrackingModal;
