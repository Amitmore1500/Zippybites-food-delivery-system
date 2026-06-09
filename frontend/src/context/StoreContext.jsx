import axios from "axios";
import { createContext, useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { food_list as fallbackFoodList } from "../assets/frontend_assets/assets";

export const StoreContext = createContext(null);

const CART_STORAGE_KEY = "cartItems";

const isAuthFailureMessage = (message) =>
  message === "Invalid session. Please login again." ||
  message === "Session expired. Please login again.";

const calculateCouponDiscount = (coupon, subtotal) => {
  const normalizedSubtotal = Number(subtotal);
  if (!coupon || !Number.isFinite(normalizedSubtotal) || normalizedSubtotal <= 0) {
    return 0;
  }

  if (normalizedSubtotal < Number(coupon.minPurchaseAmount || 0)) {
    return 0;
  }

  const discountValue = Number(coupon.discountValue);
  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    return 0;
  }

  if (coupon.discountType === "percentage") {
    return Math.min(
      Math.floor((normalizedSubtotal * discountValue) / 100),
      normalizedSubtotal
    );
  }

  return Math.min(Math.floor(discountValue), normalizedSubtotal);
};

const StoreContextProvider = (props) => {
  const [cartItems, setCartItems] = useState({});
  const url = import.meta.env.VITE_API_URL || "http://localhost:4000";
  const [token, setToken] = useState("");
  const [food_list, setFoodList] = useState([]);
  const [appliedCoupon, setAppliedCoupon] = useState(null);

  const clearCartState = useCallback(() => {
    setCartItems({});
    setAppliedCoupon(null);
    localStorage.removeItem(CART_STORAGE_KEY);
  }, []);

  const clearAuthState = useCallback(() => {
    setToken("");
    clearCartState();
    localStorage.removeItem("token");
  }, [clearCartState]);

  const handleAuthFailure = useCallback((message) => {
    clearAuthState();
    toast.error(message || "Please login again.");
  }, [clearAuthState]);

  const addToCart = async (itemId) => {
    const authToken = token || localStorage.getItem("token");

    if (!authToken) {
      clearCartState();
      toast.error("Please login to add items to your cart");
      window.dispatchEvent(new CustomEvent("open-login"));
      return false;
    }

    setCartItems((prev) => ({ ...prev, [itemId]: (prev[itemId] || 0) + 1 }));

    try {
      const response = await axios.post(
        url + "/api/cart/add",
        { itemId },
        { headers: { token: authToken } }
      );

      if (response.data.success) {
        return true;
      }

      if (isAuthFailureMessage(response.data.message)) {
        handleAuthFailure(response.data.message);
        return;
      }

      setCartItems((prev) => {
        const next = { ...prev };
        if (!next[itemId] || next[itemId] <= 1) {
          delete next[itemId];
        } else {
          next[itemId] -= 1;
        }
        return next;
      });
      toast.error(response.data.message || "Unable to update cart");
    } catch (error) {
      if (isAuthFailureMessage(error.response?.data?.message)) {
        handleAuthFailure(error.response.data.message);
        return false;
      }

      setCartItems((prev) => {
        const next = { ...prev };
        if (!next[itemId] || next[itemId] <= 1) {
          delete next[itemId];
        } else {
          next[itemId] -= 1;
        }
        return next;
      });
      toast.error(error.response?.data?.message || "Unable to update cart");
    }

    return false;
  };

  const removeFromCart = async (itemId) => {
    const authToken = token || localStorage.getItem("token");

    if (!authToken) {
      clearCartState();
      return;
    }

    if (!cartItems[itemId]) {
      return;
    }

    setCartItems((prev) => {
      const next = { ...prev };
      if (next[itemId] <= 1) {
        delete next[itemId];
      } else {
        next[itemId] -= 1;
      }
      return next;
    });

    try {
      const response = await axios.post(
        url + "/api/cart/remove",
        { itemId },
        { headers: { token: authToken } }
      );

      if (response.data.success) {
        return;
      }

      if (isAuthFailureMessage(response.data.message)) {
        handleAuthFailure(response.data.message);
        return;
      }

      setCartItems((prev) => ({ ...prev, [itemId]: (prev[itemId] || 0) + 1 }));
      toast.error(response.data.message || "Unable to update cart");
    } catch (error) {
      if (isAuthFailureMessage(error.response?.data?.message)) {
        handleAuthFailure(error.response.data.message);
        return;
      }

      setCartItems((prev) => ({ ...prev, [itemId]: (prev[itemId] || 0) + 1 }));
      toast.error(error.response?.data?.message || "Unable to update cart");
    }
  };

  const getTotalCartAmount = () => {
    if (!(token || localStorage.getItem("token"))) {
      return 0;
    }

    let totalAmount = 0;
    for (const item in cartItems) {
      if (cartItems[item] > 0) {
        let itemInfo = food_list.find((product) => product._id === item);
        if (itemInfo) {
          totalAmount += itemInfo.price * cartItems[item];
        }
      }
    }
    return totalAmount;
  };

  const getTotalCartItems = () => {
    if (!(token || localStorage.getItem("token"))) {
      return 0;
    }

    return Object.values(cartItems).reduce((total, quantity) => {
      const normalizedQuantity = Number(quantity);
      return total + (Number.isFinite(normalizedQuantity) && normalizedQuantity > 0
        ? normalizedQuantity
        : 0);
    }, 0);
  };

  const fetchFoodList = async () => {
    try {
      const response = await axios.get(url + "/api/food/list");
      if (response.data.success && response.data.data.length > 0) {
        setFoodList(response.data.data);
      } else {
        setFoodList(fallbackFoodList);
      }
    } catch (error) {
      setFoodList(fallbackFoodList);
      toast.error("Backend menu unavailable. Showing sample menu.");
    }
  };

  const loadCartData = useCallback(async (authToken) => {
    if (!authToken) {
      clearCartState();
      return;
    }

    try {
      const response = await axios.post(
        url + "/api/cart/get",
        {},
        { headers: { token: authToken } }
      );

      if (response.data.success) {
        if (localStorage.getItem("token") !== authToken) {
          return;
        }

        setCartItems(response.data.cartData || {});
        localStorage.removeItem(CART_STORAGE_KEY);
      } else if (isAuthFailureMessage(response.data.message)) {
        handleAuthFailure(response.data.message);
      }
    } catch (error) {
      if (isAuthFailureMessage(error.response?.data?.message)) {
        handleAuthFailure(error.response.data.message);
        return;
      }

      setCartItems({});
      toast.error(error.response?.data?.message || "Unable to load cart");
    }
  }, [clearCartState, handleAuthFailure, url]);

  const startUserSession = useCallback(async (authToken) => {
    clearCartState();
    setToken(authToken);
    localStorage.setItem("token", authToken);
    await loadCartData(authToken);
  }, [clearCartState, loadCartData]);

  useEffect(() => {
    async function loadData() {
      await fetchFoodList();
      const localToken = localStorage.getItem("token");
      if (localToken) {
        setToken(localToken);
        await loadCartData(localToken);
      } else {
        clearCartState();
      }
    }
    loadData();
  }, []);

  const contextValue = {
    food_list,
    cartItems,
    setCartItems,
    appliedCoupon,
    setAppliedCoupon,
    clearAppliedCoupon: () => setAppliedCoupon(null),
    getCouponDiscount: calculateCouponDiscount,
    addToCart,
    removeFromCart,
    getTotalCartAmount,
    getTotalCartItems,
    url,
    token,
    setToken,
    startUserSession,
    clearCartState,
    clearAuthState,
  };
  return (
    <StoreContext.Provider value={contextValue}>
      {props.children}
    </StoreContext.Provider>
  );
};
export default StoreContextProvider;
