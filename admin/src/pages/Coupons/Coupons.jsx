import axios from "axios";
import { PowerOff, RefreshCw, TicketPercent, Trash2 } from "lucide-react";
import { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { StoreContext } from "../../context/StoreContext";
import "./Coupons.css";

const initialFormData = {
  code: "",
  discountType: "fixed",
  discountValue: "",
  minPurchaseAmount: "",
  expiryDate: "",
};

const couponCodePattern = /^[A-Z0-9]{4,24}$/;

const sanitizeCouponCodeInput = (value) =>
  value.toUpperCase().replace(/\s+/g, "").replace(/[^A-Z0-9]/g, "").slice(0, 24);

const getTodayInputDate = () => {
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  return today.toISOString().split("T")[0];
};

const validateCouponForm = (data) => {
  const code = data.code.trim();
  const discountValue = Number(data.discountValue);
  const minPurchaseAmount = Number(data.minPurchaseAmount);

  if (
    !code ||
    !data.discountType ||
    data.discountValue === "" ||
    data.minPurchaseAmount === "" ||
    !data.expiryDate
  ) {
    return "All coupon fields are required";
  }

  if (!couponCodePattern.test(code)) {
    return "Coupon code must be 4-24 uppercase letters or numbers with no spaces";
  }

  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    return "Discount value must be greater than 0";
  }

  if (data.discountType === "percentage" && discountValue > 100) {
    return "Percentage discount cannot exceed 100%";
  }

  if (!Number.isFinite(minPurchaseAmount) || minPurchaseAmount < 0) {
    return "Minimum purchase amount cannot be negative";
  }

  const selectedExpiry = new Date(`${data.expiryDate}T23:59:59`);
  if (Number.isNaN(selectedExpiry.getTime()) || selectedExpiry < new Date()) {
    return "Expiry date cannot be a past date";
  }

  return "";
};

const formatDate = (value) => {
  if (!value) {
    return "Not set";
  }

  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getDiscountLabel = (coupon) =>
  coupon.discountType === "percentage"
    ? `${coupon.discountValue}%`
    : `Rs. ${coupon.discountValue}`;

const Coupons = ({ url }) => {
  const navigate = useNavigate();
  const { token, admin } = useContext(StoreContext);
  const [formData, setFormData] = useState(initialFormData);
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const onChangeHandler = (event) => {
    const { name, value } = event.target;
    setFormData((data) => ({
      ...data,
      [name]: name === "code" ? sanitizeCouponCodeInput(value) : value,
    }));
  };

  const fetchCoupons = async () => {
    if (!token) {
      return;
    }

    setLoading(true);
    try {
      const response = await axios.get(`${url}/api/coupon/list`, {
        headers: { token },
      });

      if (response.data.success) {
        setCoupons(response.data.data || []);
      } else {
        toast.error(response.data.message || "Unable to load coupons");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to load coupons");
    } finally {
      setLoading(false);
    }
  };

  const onSubmitHandler = async (event) => {
    event.preventDefault();
    const validationMessage = validateCouponForm(formData);
    if (validationMessage) {
      toast.error(validationMessage);
      return;
    }

    setSubmitting(true);

    try {
      const response = await axios.post(
        `${url}/api/coupon/add`,
        {
          ...formData,
          discountValue: Number(formData.discountValue),
          minPurchaseAmount: Number(formData.minPurchaseAmount || 0),
        },
        { headers: { token } }
      );

      if (response.data.success) {
        toast.success(response.data.message);
        setFormData(initialFormData);
        await fetchCoupons();
      } else {
        toast.error(response.data.message || "Unable to create coupon");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to create coupon");
    } finally {
      setSubmitting(false);
    }
  };

  const deactivateCoupon = async (couponId) => {
    try {
      const response = await axios.post(
        `${url}/api/coupon/deactivate`,
        { id: couponId },
        { headers: { token } }
      );

      if (response.data.success) {
        toast.success(response.data.message);
        await fetchCoupons();
      } else {
        toast.error(response.data.message || "Unable to deactivate coupon");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to deactivate coupon");
    }
  };

  const deleteCoupon = async (couponId) => {
    if (!window.confirm("Delete this coupon permanently?")) {
      return;
    }

    try {
      const response = await axios.post(
        `${url}/api/coupon/delete`,
        { id: couponId },
        { headers: { token } }
      );

      if (response.data.success) {
        toast.success(response.data.message);
        await fetchCoupons();
      } else {
        toast.error(response.data.message || "Unable to delete coupon");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to delete coupon");
    }
  };

  useEffect(() => {
    if (!token || !admin) {
      toast.error("Please Login First");
      navigate("/");
      return;
    }

    fetchCoupons();
  }, [admin, token, navigate]);

  return (
    <div className="coupons add">
      <div className="coupons-header">
        <div>
          <p>Admin Tools</p>
          <h2>Manage Coupons</h2>
        </div>
        <button type="button" onClick={fetchCoupons} disabled={loading}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      <form className="coupon-form" onSubmit={onSubmitHandler}>
        <div className="coupon-form-title">
          <TicketPercent size={22} />
          <span>Create Coupon</span>
        </div>
        <div className="coupon-form-grid">
          <label>
            Coupon Code
            <input
              name="code"
              value={formData.code}
              onChange={onChangeHandler}
              placeholder="WELCOME100"
              minLength="4"
              maxLength="24"
              pattern="[A-Z0-9]{4,24}"
              title="Use 4-24 uppercase letters or numbers with no spaces"
              required
            />
          </label>
          <label>
            Discount Type
            <select
              name="discountType"
              value={formData.discountType}
              onChange={onChangeHandler}
              required
            >
              <option value="fixed">Fixed amount</option>
              <option value="percentage">Percentage</option>
            </select>
          </label>
          <label>
            Discount Value
            <input
              name="discountValue"
              value={formData.discountValue}
              onChange={onChangeHandler}
              type="number"
              min="1"
              max={formData.discountType === "percentage" ? "100" : undefined}
              placeholder="100"
              required
            />
          </label>
          <label>
            Minimum Purchase Amount
            <input
              name="minPurchaseAmount"
              value={formData.minPurchaseAmount}
              onChange={onChangeHandler}
              type="number"
              min="0"
              placeholder="400"
              required
            />
          </label>
          <label>
            Expiry Date
            <input
              name="expiryDate"
              value={formData.expiryDate}
              onChange={onChangeHandler}
              type="date"
              min={getTodayInputDate()}
              required
            />
          </label>
        </div>
        <button className="coupon-submit-btn" type="submit" disabled={submitting}>
          {submitting ? "Creating..." : "Create Coupon"}
        </button>
      </form>

      <div className="coupon-table-wrap">
        <div className="coupon-table-title">
          <h3>Active Coupons</h3>
          <p>{coupons.length} coupon{coupons.length === 1 ? "" : "s"}</p>
        </div>
        <div className="coupon-table">
          <div className="coupon-table-row coupon-table-head">
            <b>Code</b>
            <b>Type</b>
            <b>Discount</b>
            <b>Minimum</b>
            <b>Expiry</b>
            <b>Used</b>
            <b>Action</b>
          </div>
          {loading && <p className="coupon-empty-row">Loading coupons...</p>}
          {!loading && coupons.length === 0 && (
            <p className="coupon-empty-row">No active coupons yet.</p>
          )}
          {!loading &&
            coupons.map((coupon) => (
              <div className="coupon-table-row" key={coupon._id}>
                <p className="coupon-code">{coupon.code}</p>
                <p>{coupon.discountType === "fixed" ? "Fixed" : "Percentage"}</p>
                <p>{getDiscountLabel(coupon)}</p>
                <p>Rs. {coupon.minPurchaseAmount}</p>
                <p>{formatDate(coupon.expiryDate)}</p>
                <p>{coupon.usedCount || 0}</p>
                <div className="coupon-actions">
                  <button
                    type="button"
                    className="deactivate-coupon"
                    onClick={() => deactivateCoupon(coupon._id)}
                    aria-label={`Deactivate ${coupon.code}`}
                  >
                    <PowerOff size={16} />
                  </button>
                  <button
                    type="button"
                    className="delete-coupon"
                    onClick={() => deleteCoupon(coupon._id)}
                    aria-label={`Delete ${coupon.code}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};

export default Coupons;
