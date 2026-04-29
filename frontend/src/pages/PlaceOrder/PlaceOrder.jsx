import { useContext, useEffect, useState } from "react";
import "./PlaceOrder.css";
import { StoreContext } from "../../context/StoreContext";
import axios from "axios";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";

const getOrderIdFromResponse = (responseData) => {
  if (responseData?.orderId) {
    return responseData.orderId;
  }

  if (!responseData?.session_url) {
    return "";
  }

  try {
    const sessionUrl = new URL(responseData.session_url, window.location.origin);
    return sessionUrl.searchParams.get("orderId") || "";
  } catch {
    return "";
  }
};

const PlaceOrder = () => {
  const navigate = useNavigate();

  const {
    getTotalCartAmount,
    token,
    food_list,
    cartItems,
    url,
    appliedCoupon,
    clearAppliedCoupon,
    getCouponDiscount,
  } = useContext(StoreContext);
  const totalCartAmount = getTotalCartAmount();
  const deliveryFee = totalCartAmount === 0 ? 0 : 20;
  const discountAmount = getCouponDiscount(appliedCoupon, totalCartAmount);
  const finalAmount =
    totalCartAmount === 0 ? 0 : totalCartAmount + deliveryFee - discountAmount;
  const [data, setData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    street: "",
    city: "",
    state: "",
    zipcode: "",
    country: "",
    phone: "",
  });

  const onChangeHandler = (event) => {
    const name = event.target.name;
    const value = event.target.value;
    setData((data) => ({ ...data, [name]: value }));
  };

  const placeOrder = async (event) => {
    event.preventDefault();
    let orderItems = [];
    food_list.forEach((item) => {
      if (cartItems[item._id] > 0) {
        const itemInfo = { ...item, quantity: cartItems[item._id] };
        orderItems.push(itemInfo);
      }
    });
    let orderData = {
      address: data,
      items: orderItems,
      amount: finalAmount,
      couponCode: discountAmount > 0 && appliedCoupon ? appliedCoupon.code : "",
    };

    try {
      let response = await axios.post(url + "/api/order/place", orderData, {
        headers: { token },
      });
      if (response.data.success) {
        const orderId = getOrderIdFromResponse(response.data);

        if (!orderId) {
          toast.error("Order created but payment reference was missing");
          return;
        }

        clearAppliedCoupon();
        navigate(`/payment-gateway?orderId=${encodeURIComponent(orderId)}`);
      } else {
        toast.error(response.data.message || "Unable to proceed to payment");
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Unable to proceed to payment"
      );
    }
  };

  useEffect(() => {
    if (!token) {
      toast.error("Please Login first");
      navigate("/cart");
    } else if (totalCartAmount === 0) {
      toast.error("Please Add Items to Cart");
      navigate("/cart");
    }
  }, [navigate, token, totalCartAmount]);

  return (
    <form className="place-order" onSubmit={placeOrder}>
      <div className="place-order-left">
        <p className="title">Delivery Information</p>
        <div className="multi-fields">
          <input
            required
            name="firstName"
            value={data.firstName}
            onChange={onChangeHandler}
            type="text"
            placeholder="First name"
          />
          <input
            required
            name="lastName"
            value={data.lastName}
            onChange={onChangeHandler}
            type="text"
            placeholder="Last name"
          />
        </div>
        <input
          required
          name="email"
          value={data.email}
          onChange={onChangeHandler}
          type="text"
          placeholder="Email Address"
        />
        <input
          required
          name="street"
          value={data.street}
          onChange={onChangeHandler}
          type="text"
          placeholder="Street"
        />
        <div className="multi-fields">
          <input
            required
            name="city"
            value={data.city}
            onChange={onChangeHandler}
            type="text"
            placeholder="City"
          />
          <input
            required
            name="state"
            value={data.state}
            onChange={onChangeHandler}
            type="text"
            placeholder="State"
          />
        </div>
        <div className="multi-fields">
          <input
            required
            name="zipcode"
            value={data.zipcode}
            onChange={onChangeHandler}
            type="text"
            placeholder="Zip Code"
          />
          <input
            required
            name="country"
            value={data.country}
            onChange={onChangeHandler}
            type="text"
            placeholder="Country"
          />
        </div>
        <input
          required
          name="phone"
          value={data.phone}
          onChange={onChangeHandler}
          type="text"
          placeholder="Phone"
        />
      </div>
      <div className="place-order-right">
        <div className="cart-total">
          <h2>Cart Totals</h2>
          <div>
            <div className="cart-total-details">
              <p>Subtotals</p>
              <p>Rs. {totalCartAmount}</p>
            </div>
            <hr />
            <div className="cart-total-details">
              <p>Delivery Fee</p>
              <p>Rs. {deliveryFee}</p>
            </div>
            <hr />
            {discountAmount > 0 && appliedCoupon && (
              <>
                <div className="cart-total-details discount-row">
                  <p>Discount ({appliedCoupon.code})</p>
                  <p>-Rs. {discountAmount}</p>
                </div>
                <hr />
              </>
            )}
            <div className="cart-total-details">
              <b>Total</b>
              <b>Rs. {finalAmount}</b>
            </div>
          </div>
          <button type="submit">MAKE PAYMENT</button>
        </div>
      </div>
    </form>
  );
};

export default PlaceOrder;
