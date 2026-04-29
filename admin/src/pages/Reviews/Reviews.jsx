import axios from "axios";
import { CheckCircle2, RefreshCw, Star, Trash2 } from "lucide-react";
import { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { StoreContext } from "../../context/StoreContext";
import "./Reviews.css";

const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const Reviews = ({ url }) => {
  const navigate = useNavigate();
  const { token, admin } = useContext(StoreContext);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busyReviewId, setBusyReviewId] = useState("");

  const fetchReviews = async () => {
    if (!token) {
      return;
    }

    setLoading(true);
    try {
      const response = await axios.get(`${url}/api/review/list`, {
        headers: { token },
      });

      if (response.data.success) {
        setReviews(response.data.data || []);
      } else {
        toast.error(response.data.message || "Unable to load reviews");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to load reviews");
    } finally {
      setLoading(false);
    }
  };

  const updateReviewStatus = async (reviewId, status) => {
    setBusyReviewId(reviewId);
    try {
      const response = await axios.post(
        `${url}/api/review/status`,
        { reviewId, status },
        { headers: { token } }
      );

      if (response.data.success) {
        toast.success(response.data.message);
        await fetchReviews();
      } else {
        toast.error(response.data.message || "Unable to update review");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to update review");
    } finally {
      setBusyReviewId("");
    }
  };

  const toggleFeatured = async (review) => {
    setBusyReviewId(review._id);
    try {
      const response = await axios.post(
        `${url}/api/review/feature`,
        { reviewId: review._id, isFeatured: !review.isFeatured },
        { headers: { token } }
      );

      if (response.data.success) {
        toast.success(response.data.message);
        await fetchReviews();
      } else {
        toast.error(response.data.message || "Unable to feature review");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to feature review");
    } finally {
      setBusyReviewId("");
    }
  };

  const deleteReview = async (reviewId) => {
    if (!window.confirm("Delete this review?")) {
      return;
    }

    setBusyReviewId(reviewId);
    try {
      const response = await axios.post(
        `${url}/api/review/delete`,
        { reviewId },
        { headers: { token } }
      );

      if (response.data.success) {
        toast.success(response.data.message);
        await fetchReviews();
      } else {
        toast.error(response.data.message || "Unable to delete review");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to delete review");
    } finally {
      setBusyReviewId("");
    }
  };

  useEffect(() => {
    if (!token || !admin) {
      toast.error("Please Login First");
      navigate("/");
      return;
    }

    fetchReviews();
  }, [admin, token, navigate]);

  return (
    <div className="reviews-page add">
      <div className="reviews-header">
        <div>
          <p>Moderation</p>
          <h2>Manage Reviews</h2>
        </div>
        <button type="button" onClick={fetchReviews} disabled={loading}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      <div className="reviews-table-wrap">
        <div className="reviews-table">
          <div className="reviews-table-row reviews-table-head">
            <b>Customer</b>
            <b>Rating</b>
            <b>Review</b>
            <b>Status</b>
            <b>Date</b>
            <b>Actions</b>
          </div>
          {loading && <p className="reviews-empty-row">Loading reviews...</p>}
          {!loading && reviews.length === 0 && (
            <p className="reviews-empty-row">No reviews submitted yet.</p>
          )}
          {!loading &&
            reviews.map((review) => (
              <div className="reviews-table-row" key={review._id}>
                <div>
                  <p className="review-customer-name">{review.userName}</p>
                  <span>Order #{String(review.orderId).slice(-8).toUpperCase()}</span>
                </div>
                <p className="review-rating">{"★".repeat(review.rating)}</p>
                <p className="review-comment">{review.comment}</p>
                <span className={`review-status ${review.status}`}>
                  {review.status}
                </span>
                <p>{formatDate(review.createdAt)}</p>
                <div className="review-actions">
                  <button
                    type="button"
                    className="approve-review"
                    disabled={busyReviewId === review._id}
                    onClick={() => updateReviewStatus(review._id, "approved")}
                    aria-label={`Approve review from ${review.userName}`}
                  >
                    <CheckCircle2 size={16} />
                  </button>
                  <button
                    type="button"
                    className={review.isFeatured ? "feature-review active" : "feature-review"}
                    disabled={busyReviewId === review._id}
                    onClick={() => toggleFeatured(review)}
                    aria-label={`Feature review from ${review.userName}`}
                  >
                    <Star size={16} />
                  </button>
                  <button
                    type="button"
                    className="delete-review"
                    disabled={busyReviewId === review._id}
                    onClick={() => deleteReview(review._id)}
                    aria-label={`Delete review from ${review.userName}`}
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

export default Reviews;
