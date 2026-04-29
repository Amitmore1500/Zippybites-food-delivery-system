import "./Footer.css";
import { assets } from "../../assets/frontend_assets/assets";

const Footer = () => {
  return (
    <div className="footer" id="footer">
      <div className="footer-content">
        <div className="footer-content-left">
          <h1 className="logo" style={{color: '#ff5722', fontSize: '32px'}}>Zippybites</h1>
          <p>
            Zippybites is a modern food delivery platform crafted to bring your favorite
            meals right to your doorstep. Experience blazing fast service, explore multiple 
            delicious cuisines, and enjoy a seamless, highly intuitive user experience 
            that makes ordering food a breeze.
          </p>
          <div className="footer-social-icons">
            <img src={assets.facebook_icon} alt="" />
            <img src={assets.twitter_icon} alt="" />
            <img src={assets.linkedin_icon} alt="" />
          </div>
        </div>
        <div className="footer-content-center">
          <h2>Company</h2>
          <ul>
            <li>Home</li>
            <li>About us</li>
            <li>Delivery</li>
            <li>Privacy Policy</li>
          </ul>
        </div>
        <div className="footer-content-right">
          <h2>Get in touch</h2>
          <ul>
            <li>+92-308-4900522</li>
            <li>contact@zippybites.com</li>
          </ul>
        </div>
      </div>
      <hr />
      <p className="footer-copyright">
        Copyright 2024 @ Zippybites.com - All Right Reserved.
      </p>
    </div>
  );
};

export default Footer;
