import axios from "axios";
import { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { StoreContext } from "../../context/StoreContext";
import { assets } from "../../assets/frontend_assets/assets";
import "./Cart.css";

const getCouponLabel = (coupon) =>
  coupon.discountType === "percentage"
    ? `${coupon.discountValue}% off`
    : `₹${coupon.discountValue} off`;

const getCouponDetails = (coupon) =>
  coupon.discountType === "percentage"
    ? `Save ${coupon.discountValue}% on orders above ₹${coupon.minPurchaseAmount}`
    : `Get ₹${coupon.discountValue} off on orders above ₹${coupon.minPurchaseAmount}`;

const couponCodePattern = /^[A-Z0-9]{4,24}$/;

const sanitizeCouponInput = (value) =>
  value.toUpperCase().replace(/\s+/g, "").replace(/[^A-Z0-9]/g, "").slice(0, 24);

const formatExpiryDate = (value) => {
  const expiryDate = new Date(value);

  if (Number.isNaN(expiryDate.getTime())) {
    return "";
  }

  const day = String(expiryDate.getDate()).padStart(2, "0");
  const month = expiryDate.toLocaleString("en-IN", { month: "long" });
  return `${day} ${month}, ${expiryDate.getFullYear()}`;
};

const getExpiryDisplay = (value) => {
  const expiryDate = new Date(value);
  const formattedDate = formatExpiryDate(value);

  if (!formattedDate) {
    return { text: "Expiry date unavailable", isUrgent: true };
  }

  const timeLeft = expiryDate.getTime() - Date.now();

  if (timeLeft <= 0) {
    return { text: `Expired on: ${formattedDate}`, isUrgent: true };
  }

  if (timeLeft < 24 * 60 * 60 * 1000) {
    return { text: `Expiring Soon! ${formattedDate}`, isUrgent: true };
  }

  return { text: `Valid until: ${formattedDate}`, isUrgent: false };
};

const Cart = () => {
  const {
    food_list,
    cartItems,
    addToCart,
    removeFromCart,
    getTotalCartAmount,
    url,
    token,
    appliedCoupon,
    setAppliedCoupon,
    getCouponDiscount,
    clearCartState,
  } = useContext(StoreContext);

  const navigate = useNavigate();
  const authToken = token || localStorage.getItem("token");
  const cartTotal = getTotalCartAmount();
  const [couponCode, setCouponCode] = useState(appliedCoupon?.code || "");
  const [promoMessage, setPromoMessage] = useState(null);
  const [showCouponsModal, setShowCouponsModal] = useState(false);
  const [availableCoupons, setAvailableCoupons] = useState([]);
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
  const deliveryFee = cartTotal === 0 ? 0 : 20;
  const discountAmount = getCouponDiscount(appliedCoupon, cartTotal);
  const finalTotal =
    cartTotal === 0 ? 0 : cartTotal + deliveryFee - discountAmount;
  const hasPositiveCartItems = Object.values(cartItems).some(
    (quantity) => Number(quantity) > 0
  );
  const hasCartItems = Boolean(authToken) && hasPositiveCartItems;

  const handleQuantityDecrease = (itemId) => {
    if (cartItems[itemId] > 1) {
      removeFromCart(itemId);
    }
  };

  const fetchAvailableCoupons = async () => {
    try {
      const response = await axios.get(`${url}/api/coupon/available`);
      if (response.data.success) {
        setAvailableCoupons(response.data.data || []);
      }
    } catch {
      setAvailableCoupons([]);
    }
  };

  const applyCoupon = async (code) => {
    const normalizedCode = code.trim().toUpperCase();

    if (!normalizedCode) {
      setPromoMessage({ type: "error", text: "Enter or select a coupon code." });
      return;
    }

    if (!couponCodePattern.test(normalizedCode)) {
      setPromoMessage({
        type: "error",
        text: "Coupon code must be 4-24 uppercase letters or numbers with no spaces.",
      });
      return;
    }

    if (!authToken) {
      setPromoMessage({ type: "error", text: "Please login to apply coupons." });
      return;
    }

    setIsApplyingCoupon(true);
    try {
      const response = await axios.post(
        `${url}/api/coupon/validate`,
        { code: normalizedCode, subtotal: cartTotal },
        { headers: { token: authToken } }
      );

      if (response.data.success) {
        const coupon = response.data.coupon;
        setCouponCode(coupon.code);
        setAppliedCoupon(coupon);
        setShowCouponsModal(false);
        setPromoMessage({
          type: "success",
          text: `${coupon.code} applied. You saved ₹${response.data.discountAmount}.`,
        });
      } else {
        setAppliedCoupon(null);
        setPromoMessage({
          type: "error",
          text: response.data.message || "Coupon could not be applied.",
        });
      }
    } catch (error) {
      setAppliedCoupon(null);
      setPromoMessage({
        type: "error",
        text: error.response?.data?.message || "Coupon could not be applied.",
      });
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  const handleCouponSubmit = (event) => {
    event.preventDefault();
    applyCoupon(couponCode);
  };

  const removeCoupon = () => {
    setCouponCode("");
    setAppliedCoupon(null);
    setPromoMessage({ type: "success", text: "Coupon removed." });
  };

  useEffect(() => {
    fetchAvailableCoupons();
  }, [url]);

  useEffect(() => {
    if (!authToken && hasPositiveCartItems) {
      clearCartState();
      setCouponCode("");
      setPromoMessage(null);
    }
  }, [authToken, clearCartState, hasPositiveCartItems]);

  useEffect(() => {
    if (appliedCoupon && cartTotal < appliedCoupon.minPurchaseAmount) {
      setAppliedCoupon(null);
      setPromoMessage({
        type: "error",
        text: `${appliedCoupon.code} was removed because the cart total is below ₹${appliedCoupon.minPurchaseAmount}.`,
      });
    }
  }, [appliedCoupon, cartTotal, setAppliedCoupon]);

  const goBackToMenu = () => {
    navigate("/");
    setTimeout(() => {
      document.getElementById("explore-menu")?.scrollIntoView({
        behavior: "smooth",
      });
    }, 100);
  };

  if (!hasCartItems) {
    return (
      <div className="cart empty-cart-state">
        <div className="empty-cart-card">
          <div className="empty-cart-icon">
            <img src={assets.basket_icon} alt="" />
          </div>
          <h2>Your Cart is Empty</h2>
          <p>Browse the menu and add your favorite Zippybites meals.</p>
          <button type="button" onClick={goBackToMenu}>
            Return to Menu
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="cart">
      <div className="cart-items">
        <div className="cart-items-title">
          <p>Items</p>
          <p>Title</p>
          <p>Price</p>
          <p>Quantity</p>
          <p>Total</p>
          <p>Remove</p>
        </div>
        <br />
        <hr />
        {food_list.map((item) => {
          if (cartItems[item._id] > 0) {
            const quantity = cartItems[item._id];
            return (
              <div key={item._id}>
                <div className="cart-items-title cart-items-item">
                  <img
                    src={
                      item.image?.startsWith?.("http") ||
                      item.image?.startsWith?.("/")
                        ? item.image
                        : url + "/images/" + item.image
                    }
                    alt=""
                  />
                  <p>{item.name}</p>
                  <p>₹{item.price}</p>
                  <div className="quantity-selector">
                    <button
                      type="button"
                      onClick={() => handleQuantityDecrease(item._id)}
                      disabled={quantity === 1}
                      aria-label={`Decrease ${item.name} quantity`}
                    >
                      -
                    </button>
                    <span>{quantity}</span>
                    <button
                      type="button"
                      onClick={() => addToCart(item._id)}
                      aria-label={`Increase ${item.name} quantity`}
                    >
                      +
                    </button>
                  </div>
                  <p>₹{item.price * quantity}</p>
                  <p onClick={() => removeFromCart(item._id)} className="cross">
                    x
                  </p>
                </div>
                <hr />
              </div>
            );
          }

          return null;
        })}
      </div>
      <div className="cart-bottom">
        <div className="cart-total">
          <h2>Cart Totals</h2>
          <div>
            <div className="cart-total-details">
              <p>Subtotals</p>
              <p>₹{cartTotal}</p>
            </div>
            <hr />
            <div className="cart-total-details">
              <p>Delivery Fee</p>
              <p>₹{deliveryFee}</p>
            </div>
            <hr />
            {discountAmount > 0 && appliedCoupon && (
              <>
                <div className="cart-total-details discount-row">
                  <p>Discount ({appliedCoupon.code})</p>
                  <p>-₹{discountAmount}</p>
                </div>
                <hr />
              </>
            )}
            <div className="cart-total-details">
              <b>Total</b>
              <b>₹{finalTotal}</b>
            </div>
          </div>
          <button onClick={() => navigate("/order")}>PROCEED TO CHECKOUT</button>
        </div>
        <div className="cart-promocode">
          <div>
            <div className="cart-promocode-header">
              <p>If you have a promocode, Enter it here</p>
              <button type="button" onClick={() => setShowCouponsModal(true)}>
                View Coupons
              </button>
            </div>
            <form className="cart-promocode-input" onSubmit={handleCouponSubmit}>
              <input
                type="text"
                placeholder="promo code"
                value={couponCode}
                onChange={(event) =>
                  setCouponCode(sanitizeCouponInput(event.target.value))
                }
                minLength="4"
                maxLength="24"
                pattern="[A-Z0-9]{4,24}"
                title="Use 4-24 uppercase letters or numbers with no spaces"
              />
              <button type="submit" disabled={isApplyingCoupon}>
                {isApplyingCoupon ? "Applying" : "Submit"}
              </button>
            </form>
            {appliedCoupon && (
              <div className="applied-coupon">
                <span>{appliedCoupon.code} applied</span>
                <button type="button" onClick={removeCoupon}>
                  Remove
                </button>
              </div>
            )}
            {promoMessage && (
              <p className={`promocode-message ${promoMessage.type}`}>
                {promoMessage.text}
              </p>
            )}
          </div>
        </div>
      </div>
      {showCouponsModal && (
        <div
          className="coupon-modal-overlay"
          onClick={() => setShowCouponsModal(false)}
        >
          <div
            className="coupon-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="coupon-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="coupon-modal-header">
              <div>
                <h3 id="coupon-modal-title">Available Coupons</h3>
                <p>Choose an offer for your Zippybites cart</p>
              </div>
              <button type="button" onClick={() => setShowCouponsModal(false)}>
                x
              </button>
            </div>
            <div className="coupon-list">
              {availableCoupons.length === 0 && (
                <div className="coupon-empty">No offers available right now.</div>
              )}
              {availableCoupons.map((coupon) => {
                const canApply = cartTotal >= coupon.minPurchaseAmount;
                const expiryDisplay = getExpiryDisplay(coupon.expiryDate);
                return (
                  <div className="coupon-card" key={coupon._id || coupon.code}>
                    <div>
                      <span>{coupon.code}</span>
                      <h4>{getCouponLabel(coupon)}</h4>
                      <p>{getCouponDetails(coupon)}</p>
                      <p
                        className={`coupon-expiry ${
                          expiryDisplay.isUrgent ? "urgent" : ""
                        }`}
                      >
                        {expiryDisplay.text}
                      </p>
                      <small>
                        Minimum order: ₹{coupon.minPurchaseAmount}
                      </small>
                    </div>
                    <button
                      type="button"
                      onClick={() => applyCoupon(coupon.code)}
                      disabled={!canApply || isApplyingCoupon}
                    >
                      {canApply ? "Apply" : "Locked"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Cart;
