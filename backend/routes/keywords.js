const Record = require("../models/MarketingRecord");
const router = require("express").Router();
const { protect } = require("../middleware/authMiddleware");
const { research } = require("../services/keywordResearch");

router.post("/", protect, async (req,res) => {
  const input = req.body?.query;
  if (typeof input !== "string" || !input.trim() || input.length > 100 || !/[\p{L}\p{N}]/u.test(input))
    return res.status(400).json({ message: "Enter a topic of up to 100 characters." });
  try {
    const report = await research(input.trim().replace(/\s+/g," "));
    try {
      await Record.create({ owner: req.user.id, kind: "keywords", data: report });
      res.json({ ...report, saved: true });
    } catch {
      res.json({ ...report, saved: false });
    }
  } catch {
    res.status(502).json({ message: "No live suggestions returned. Try a broader phrase or retry later." });
  }
});

module.exports = router;
