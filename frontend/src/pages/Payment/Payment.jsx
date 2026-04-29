import { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import "./Payment.css";
import { StoreContext } from "../../context/StoreContext";

const bankOptions = [
  "State Bank of India",
  "HDFC Bank",
  "ICICI Bank",
  "Axis Bank",
  "Kotak Mahindra Bank",
  "Punjab National Bank",
  "Bank of Baroda",
];

const methodLabels = {
  upi: "UPI",
  card: "Card",
  netbanking: "Netbanking",
  cash: "Cash on Delivery",
};

const Payment = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const orderId = searchParams.get("orderId");

  const { url, token, clearAuthState, clearCartState } = useContext(StoreContext);

  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [orderInfo, setOrderInfo] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("upi");

  const [upiId, setUpiId] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardName, setCardName] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [selectedBank, setSelectedBank] = useState(bankOptions[0]);

  const authToken = token || localStorage.getItem("token");

  const amountText = useMemo(() => {
    if (!orderInfo?.amount) {
      return "Rs. 0.00";
    }
    return `Rs. ${Number(orderInfo.amount).toFixed(2)}`;
  }, [orderInfo]);

  const qrText = useMemo(() => {
    const amount = Number(orderInfo?.amount || 0).toFixed(2);
    return `upi://pay?pa=zippybites@bank&pn=Zippybites&am=${amount}&cu=INR`;
  }, [orderInfo]);

  const handleAuthFailure = (message) => {
    clearAuthState();
    toast.error(message || "Please login again");
    navigate("/");
  };

  const fetchPaymentInfo = async () => {
    if (!orderId) {
      toast.error("Invalid order reference");
      navigate("/cart");
      return;
    }

    if (!authToken) {
      toast.error("Please login first");
      navigate("/cart");
      return;
    }

    try {
      const response = await axios.post(
        `${url}/api/order/payment-info`,
        { orderId },
        { headers: { token: authToken } }
      );

      if (!response.data.success) {
        const message = response.data.message;
        if (
          message === "Invalid session. Please login again." ||
          message === "Session expired. Please login again."
        ) {
          handleAuthFailure(message);
          return;
        }

        toast.error(message || "Unable to load payment information");
        navigate("/cart");
        return;
      }

      const data = response.data.data;
      setOrderInfo(data);

      if (data.paymentStatus === "paid" || data.paymentStatus === "cash_on_delivery") {
        toast.success("Order already confirmed");
        navigate("/myorders");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to load payment information");
      navigate("/cart");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPaymentInfo();
  }, [orderId, token]);

  const generateReference = (prefix) => {
    const random = Math.floor(Math.random() * 9000 + 1000);
    return `${prefix}-${Date.now()}-${random}`;
  };

  const buildPaymentPayload = () => {
    if (!orderInfo?._id) {
      toast.error("Order is not ready for payment");
      return null;
    }

    if (paymentMethod === "upi") {
      const normalizedUpi = upiId.trim().toLowerCase();
      if (!/^[a-z0-9._-]{2,}@[a-z]{2,}$/i.test(normalizedUpi)) {
        toast.error("Enter a valid UPI ID");
        return null;
      }

      return {
        orderId: orderInfo._id,
        paymentMethod,
        transactionId: generateReference("UPI"),
        paymentDetails: {
          upiId: normalizedUpi,
          note: "Dummy UPI payment",
        },
      };
    }

    if (paymentMethod === "card") {
      const cleanCard = cardNumber.replace(/\s+/g, "");
      if (!/^\d{16}$/.test(cleanCard)) {
        toast.error("Enter a valid 16-digit card number");
        return null;
      }

      if (!cardName.trim()) {
        toast.error("Card holder name is required");
        return null;
      }

      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry)) {
        toast.error("Enter card expiry in MM/YY format");
        return null;
      }

      if (!/^\d{3,4}$/.test(cardCvv)) {
        toast.error("Enter a valid CVV");
        return null;
      }

      return {
        orderId: orderInfo._id,
        paymentMethod,
        transactionId: generateReference("CRD"),
        paymentDetails: {
          cardLast4: cleanCard.slice(-4),
          cardHolder: cardName.trim(),
          note: "Dummy card payment",
        },
      };
    }

    if (paymentMethod === "netbanking") {
      return {
        orderId: orderInfo._id,
        paymentMethod,
        transactionId: generateReference("NBT"),
        paymentDetails: {
          bank: selectedBank,
          accountMask: "XXXXXX2391",
          note: "Dummy netbanking payment",
        },
      };
    }

    return {
      orderId: orderInfo._id,
      paymentMethod,
      transactionId: generateReference("COD"),
      paymentDetails: {
        note: "Cash payment on delivery",
      },
    };
  };

  const handlePayNow = async () => {
    if (!authToken) {
      toast.error("Please login first");
      navigate("/cart");
      return;
    }

    const payload = buildPaymentPayload();
    if (!payload) {
      return;
    }

    try {
      setPaying(true);
      const response = await axios.post(`${url}/api/order/verify`, payload, {
        headers: { token: authToken },
      });

      if (!response.data.success) {
        const message = response.data.message;

        if (
          message === "Invalid session. Please login again." ||
          message === "Session expired. Please login again."
        ) {
          handleAuthFailure(message);
          return;
        }

        toast.error(message || "Payment failed");
        return;
      }

      clearCartState();
      toast.success(response.data.message || "Payment successful");
      navigate("/myorders", { state: { invoiceOrderId: orderInfo._id } });
    } catch (error) {
      toast.error(error.response?.data?.message || "Payment failed");
    } finally {
      setPaying(false);
    }
  };

  const formatCardNumber = (value) =>
    value
      .replace(/\D/g, "")
      .slice(0, 16)
      .replace(/(.{4})/g, "$1 ")
      .trim();

  const formatCardExpiry = (value) => {
    const digits = value.replace(/\D/g, "").slice(0, 4);
    if (digits.length < 3) {
      return digits;
    }
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  };

  if (loading) {
    return (
      <div className="payment-loading">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div className="payment-page">
      <div className="payment-main-card">
        <div className="payment-left">
          <p className="payment-title">Choose Payment Method</p>
          <div className="payment-tabs">
            <button
              type="button"
              className={paymentMethod === "upi" ? "active" : ""}
              onClick={() => setPaymentMethod("upi")}
            >
              UPI
            </button>
            <button
              type="button"
              className={paymentMethod === "card" ? "active" : ""}
              onClick={() => setPaymentMethod("card")}
            >
              Card
            </button>
            <button
              type="button"
              className={paymentMethod === "netbanking" ? "active" : ""}
              onClick={() => setPaymentMethod("netbanking")}
            >
              Netbanking
            </button>
            <button
              type="button"
              className={paymentMethod === "cash" ? "active" : ""}
              onClick={() => setPaymentMethod("cash")}
            >
              Cash
            </button>
          </div>

          {paymentMethod === "upi" && (
            <div className="payment-panel">
              <p className="panel-heading">Scan & Pay</p>
              <div className="upi-scanner-wrap">
                <div className="upi-scanner">
                  <div className="qr-grid"></div>
                  <div className="scanner-line"></div>
                  <div className="qr-corners top-left"></div>
                  <div className="qr-corners top-right"></div>
                  <div className="qr-corners bottom-left"></div>
                  <div className="qr-corners bottom-right"></div>
                </div>
                <p className="qr-caption">Scan this dummy QR in your UPI app</p>
                <code>{qrText}</code>
              </div>
              <label htmlFor="upiId">UPI ID</label>
              <input
                id="upiId"
                type="text"
                placeholder="example@upi"
                value={upiId}
                onChange={(event) => setUpiId(event.target.value)}
              />
            </div>
          )}

          {paymentMethod === "card" && (
            <div className="payment-panel">
              <p className="panel-heading">Pay Using Card</p>
              <label htmlFor="cardNumber">Card Number</label>
              <input
                id="cardNumber"
                type="text"
                placeholder="1234 5678 9012 3456"
                value={cardNumber}
                onChange={(event) => setCardNumber(formatCardNumber(event.target.value))}
              />

              <label htmlFor="cardName">Card Holder Name</label>
              <input
                id="cardName"
                type="text"
                placeholder="Name on card"
                value={cardName}
                onChange={(event) => setCardName(event.target.value)}
              />

              <div className="card-bottom-fields">
                <div>
                  <label htmlFor="cardExpiry">Expiry (MM/YY)</label>
                  <input
                    id="cardExpiry"
                    type="text"
                    placeholder="MM/YY"
                    value={cardExpiry}
                    onChange={(event) => setCardExpiry(formatCardExpiry(event.target.value))}
                  />
                </div>
                <div>
                  <label htmlFor="cardCvv">CVV</label>
                  <input
                    id="cardCvv"
                    type="password"
                    placeholder="***"
                    value={cardCvv}
                    onChange={(event) => setCardCvv(event.target.value.replace(/\D/g, "").slice(0, 4))}
                  />
                </div>
              </div>
            </div>
          )}

          {paymentMethod === "netbanking" && (
            <div className="payment-panel">
              <p className="panel-heading">Pay Using Netbanking</p>
              <label htmlFor="bankName">Select Bank</label>
              <select
                id="bankName"
                value={selectedBank}
                onChange={(event) => setSelectedBank(event.target.value)}
              >
                {bankOptions.map((bank) => (
                  <option key={bank} value={bank}>
                    {bank}
                  </option>
                ))}
              </select>
              <p className="netbanking-note">
                You will be redirected to your bank in real systems. This is a realistic dummy flow.
              </p>
            </div>
          )}

          {paymentMethod === "cash" && (
            <div className="payment-panel">
              <p className="panel-heading">Cash on Delivery</p>
              <p className="cash-note">
                Pay with cash when the order is delivered. Your order will be confirmed immediately.
              </p>
            </div>
          )}
        </div>

        <div className="payment-right">
          <div className="payment-summary">
            <p className="summary-title">Order Summary</p>
            <div className="summary-row">
              <span>Order ID</span>
              <span>#{orderInfo?._id?.slice(-8)?.toUpperCase() || "N/A"}</span>
            </div>
            <div className="summary-row">
              <span>Items</span>
              <span>{orderInfo?.items?.length || 0}</span>
            </div>
            <div className="summary-row">
              <span>Payment Method</span>
              <span>{methodLabels[paymentMethod]}</span>
            </div>
            <div className="summary-row total-row">
              <span>Total</span>
              <span>{amountText}</span>
            </div>
            <button
              type="button"
              onClick={handlePayNow}
              disabled={paying}
              className="pay-now-btn"
            >
              {paying ? "Processing..." : paymentMethod === "cash" ? "Confirm Order" : "Pay Now"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Payment;
