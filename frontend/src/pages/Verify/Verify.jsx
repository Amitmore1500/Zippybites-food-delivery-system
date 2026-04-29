import { useContext, useEffect } from 'react'
import './Verify.css'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { StoreContext } from '../../context/StoreContext';
import axios from 'axios';
import { toast } from "react-toastify";

const Verify = () => {
    const [searchParams]=useSearchParams();
    const orderId=searchParams.get("orderId");
    const sessionId = searchParams.get("sessionId");
    const canceled = searchParams.get("canceled");
    const {url, token, clearAuthState, clearCartState} =useContext(StoreContext);
    const navigate= useNavigate();

    useEffect(()=>{
        const verifyPayment = async () => {
            const authToken = token || localStorage.getItem("token");

            if (!orderId) {
                toast.error("Invalid order reference");
                navigate("/cart");
                return;
            }

            if (!sessionId && canceled !== "true") {
                navigate(`/payment-gateway?orderId=${orderId}`);
                return;
            }

            if (!authToken) {
                toast.error("Please login first");
                navigate("/cart");
                return;
            }

            try {
                const response = await axios.post(
                    url + "/api/order/verify",
                    { orderId, sessionId, canceled },
                    { headers: { token: authToken } }
                );

                if (response.data.success) {
                    clearCartState();
                    navigate("/myorders", { state: { invoiceOrderId: orderId } });
                    toast.success("Order Placed Successfully");
                    return;
                }

                if (
                    response.data.message === "Invalid session. Please login again." ||
                    response.data.message === "Session expired. Please login again."
                ) {
                    clearAuthState();
                    navigate("/");
                    return;
                }

                toast.error(response.data.message || "Something went wrong");
                navigate(canceled === "true" ? "/cart" : "/");
            } catch (error) {
                toast.error(error.response?.data?.message || "Unable to verify payment");
                navigate("/");
            }
        };

        verifyPayment();
    },[canceled, clearAuthState, clearCartState, navigate, orderId, sessionId, token, url])

  return (
    <div className='verify'>
        <div className="spinner"></div>
    </div>
  )
}

export default Verify
