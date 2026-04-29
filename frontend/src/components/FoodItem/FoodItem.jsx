import { useContext } from "react";
import "./FoodItem.css";
import { assets } from "../../assets/frontend_assets/assets";
import { StoreContext } from "../../context/StoreContext";

const FoodItem = ({ id, name, price, description, image }) => {
  const {cartItems,addToCart,removeFromCart,url,token}=useContext(StoreContext);
  const authToken = token || localStorage.getItem("token");
  const quantity = authToken ? cartItems[id] : 0;
  const imageSrc = image?.startsWith?.("http") || image?.startsWith?.("/")
    ? image
    : `${url}/images/${image}`;

  return (
    <div className="food-item">
      <div className="food-item-img-container">
        <img src={imageSrc} alt="" className="food-item-image" />
        {!quantity ? (
          <img
            className="add"
            onClick={() => addToCart(id)}
            src={assets.add_icon_white}
            alt=""
          />
        ) : (
          <div className="food-item-counter">
            <img onClick={()=>removeFromCart(id)} src={assets.remove_icon_red} alt="" />
            <p>{quantity}</p>
            <img onClick={()=>addToCart(id)} src={assets.add_icon_green} alt="" />
          </div>
        )}
      </div>
      <div className="food-item-info">
        <div className="food-item-name-rating">
          <p>{name}</p>
          <img src={assets.rating_starts} alt="" />
        </div>
        <p className="food-item-desc">{description}</p>
        <p className="food-item-price">₹{price}</p>
      </div>
    </div>
  );
};

export default FoodItem;
