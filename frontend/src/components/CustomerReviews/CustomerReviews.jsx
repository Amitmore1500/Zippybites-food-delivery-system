import axios from "axios";
import { useEffect, useState } from "react";
import "./CustomerReviews.css";

const CustomerReviews = () => {
  const url = import.meta.env.VITE_API_URL || "http://localhost:4000";
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    const fetchReviews = async () => {
      try {
        const response = await axios.get(`${url}/api/review/public`);
        if (response.data.success) {
          setReviews(response.data.data || []);
        }
      } catch {
        setReviews([]);
      }
    };

    fetchReviews();
  }, [url]);

  if (!reviews.length) {
    return null;
  }

  return (
    <section className="customer-reviews">
      <div className="customer-reviews-heading">
        <p>Reviews</p>
        <h2>What our Customers Say</h2>
      </div>
      <div className="customer-reviews-list">
        {reviews.map((review) => (
          <article className="customer-review-card" key={review._id}>
            <div className="customer-review-stars" aria-label={`${review.rating} star review`}>
              {"★".repeat(review.rating)}
              <span>{"★".repeat(5 - review.rating)}</span>
            </div>
            <p className="customer-review-comment">&ldquo;{review.comment}&rdquo;</p>
            <div className="customer-review-footer">
              <strong>{review.userName}</strong>
              {review.rating === 5 && (
                <span className="verified-purchase">Verified Purchase</span>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};

export default CustomerReviews;
