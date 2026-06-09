import jwt from "jsonwebtoken";

const authMiddleware = async (req, res, next) => {
  const bearerToken = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice(7)
    : undefined;
  const token = req.headers.token || bearerToken;

  if (!token) {
    return res.status(401).json({ success: false, message: "Authentication token missing" });
  }
  try {
    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: "JWT_SECRET is not configured in backend/.env",
      });
    }

    const token_decode = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = token_decode.id;

    if (!req.body || typeof req.body !== "object") {
      req.body = {};
    }
    req.body.userId = token_decode.id;

    next();
  } catch (error) {
    console.log(error);
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Session expired. Please login again.",
      });
    }

    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "Invalid session. Please login again.",
      });
    }

    res.status(401).json({ success: false, message: "Authentication failed" });
  }
};
export default authMiddleware;
