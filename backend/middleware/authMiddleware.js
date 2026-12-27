const jwt = require("jsonwebtoken");

const User = require("../models/User");

const protect = async (req, res, next) => {
  try {
    // Get Authorization Header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authorization token missing",
      });
    }

    // Extract Token
    const token = authHeader.split(" ")[1];

    // Verify Token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded.id || !(await User.exists({ _id: decoded.id, suspended: { $ne: true }, ...(decoded.version ? {sessionVersion:decoded.version}:{$or:[{sessionVersion:0},{sessionVersion:{$exists:false}}]}) }))) {
      return res.status(401).json({ success: false, message: "Account unavailable" });
    }
    req.user = decoded;

    next();
  } catch (error) {
    if (!(error instanceof jwt.JsonWebTokenError)) return next(error);

    return res.status(401).json({
      success: false,
      message: "Session invalid or expired",
    });
  }
};

module.exports = {
  protect,
};