const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const router = express.Router();

const { generateContent } = require("../controllers/contentController");

router.post("/generate-content", protect, generateContent);

module.exports = router;