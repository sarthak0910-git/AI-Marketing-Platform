const express = require("express");
const router = express.Router();

const {
  registerUser,
  loginUser,
  getProfile,
} = require("../controllers/authController");

// 👇 Ye line add karo
const { protect } = require("../middleware/authMiddleware");

router.use(require("./recovery"));
// Register Route
router.post("/register", registerUser);
router.post("/login", require("../middleware/owner").limit(12), loginUser);
router.get("/profile", protect, getProfile);

module.exports = router;