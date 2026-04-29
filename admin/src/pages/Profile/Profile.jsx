import { useContext, useEffect, useState } from "react";
import "./Profile.css";
import { assets } from "../../assets/assets";
import { StoreContext } from "../../context/StoreContext";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";

const Profile = () => {
  const navigate = useNavigate();
  const { token, admin } = useContext(StoreContext);
  const [isEditing, setIsEditing] = useState(false);
  const [profileData, setProfileData] = useState({
    name: "Admin",
    email: "admin@zippybites.com",
  });
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
  });

  useEffect(() => {
    if (!token || !admin) {
      toast.error("Please Login First");
      navigate("/");
    }
  }, [admin, token, navigate]);

  const onProfileChange = (event) => {
    const { name, value } = event.target;
    setProfileData((data) => ({ ...data, [name]: value }));
  };

  const onPasswordChange = (event) => {
    const { name, value } = event.target;
    setPasswordData((data) => ({ ...data, [name]: value }));
  };

  const onProfileSubmit = (event) => {
    event.preventDefault();
    setIsEditing(false);
    toast.success("Profile updated");
  };

  const onPasswordSubmit = (event) => {
    event.preventDefault();
    setPasswordData({
      currentPassword: "",
      newPassword: "",
    });
    toast.success("Password updated");
  };

  return (
    <div className="profile-page">
      <div className="profile-card">
        <div className="profile-card-header">
          <img src={assets.profile_image} alt="Admin" className="profile-avatar" />
          <div>
            <p className="profile-role">Zippybites Admin</p>
            <h2>{profileData.name}</h2>
            <p>{profileData.email}</p>
          </div>
        </div>

        <form onSubmit={onProfileSubmit} className="profile-form">
          <div className="profile-input-grid">
            <label>
              Name
              <input
                type="text"
                name="name"
                value={profileData.name}
                onChange={onProfileChange}
                disabled={!isEditing}
              />
            </label>
            <label>
              Email
              <input
                type="email"
                name="email"
                value={profileData.email}
                onChange={onProfileChange}
                disabled={!isEditing}
              />
            </label>
          </div>

          <button
            className="profile-edit-btn"
            type={isEditing ? "submit" : "button"}
            onClick={() => !isEditing && setIsEditing(true)}
          >
            {isEditing ? "Save Profile" : "Edit Profile"}
          </button>
        </form>
      </div>

      <div className="profile-card password-card">
        <div className="section-title">
          <h3>Change Password</h3>
          <p>Keep your admin account credentials secure.</p>
        </div>

        <form onSubmit={onPasswordSubmit} className="password-form">
          <label>
            Current Password
            <input
              type="password"
              name="currentPassword"
              value={passwordData.currentPassword}
              onChange={onPasswordChange}
              placeholder="Enter current password"
              required
            />
          </label>
          <label>
            New Password
            <input
              type="password"
              name="newPassword"
              value={passwordData.newPassword}
              onChange={onPasswordChange}
              placeholder="Enter new password"
              required
            />
          </label>
          <button className="password-btn" type="submit">
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
};

export default Profile;
