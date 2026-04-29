import { useContext, useState } from "react";
import "./Navbar.css";
import { assets } from "../../assets/assets";
import { StoreContext } from "../../context/StoreContext";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";

const Navbar = () => {
  const navigate = useNavigate();
  const [showDropdown, setShowDropdown] = useState(false);
  const { setAdmin, setToken } = useContext(StoreContext);

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("admin");
    setToken("");
    setAdmin(false);
    setShowDropdown(false);
    toast.success("Logout Successfully");
    navigate("/");
  };

  return (
    <div className="navbar">
      <h1 className="logo" style={{ color: "#ff5722" }}>
        Zippybites
      </h1>

      <div className="profile-menu">
        <button
          className="profile-button"
          type="button"
          onClick={() => setShowDropdown((prev) => !prev)}
          aria-expanded={showDropdown}
          aria-label="Open admin menu"
        >
          <img className="profile" src={assets.profile_image} alt="Admin" />
        </button>

        {showDropdown && (
          <div className="profile-dropdown">
            <div className="dropdown-header">
              <h3>Admin</h3>
              <p>admin@zippybites.com</p>
            </div>

            <ul className="dropdown-menu">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setShowDropdown(false);
                    navigate("/profile");
                  }}
                >
                  My Profile
                </button>
              </li>
              <li>
                <button type="button">Settings</button>
              </li>
              <li className="dropdown-divider"></li>
              <li>
                <button className="logout-option" type="button" onClick={logout}>
                  Logout
                </button>
              </li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

export default Navbar;
