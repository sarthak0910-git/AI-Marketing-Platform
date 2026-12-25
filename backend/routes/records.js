const router = require("express").Router();
const Record = require("../models/MarketingRecord");
const { protect } = require("../middleware/authMiddleware");

router.use(protect);
router.get("/:kind", async (req, res) => {
  const { kind } = req.params;
  if (!Record.schema.path("kind").enumValues.includes(kind)) return res.sendStatus(404);
  const records = await Record.find({ owner: req.user.id, kind })
    .sort({ createdAt: -1 }).limit(100).select("data createdAt").lean();
  res.json({ records });
});

const text = value => typeof value === "string" && value.trim().length > 0;
const valid = new Map([
  ["campaigns", d => text(d.name)],
  ["workflows", d => text(d.name) && text(d.trigger) && Number.isInteger(d.steps) &&
    typeof d.active === "boolean" && Number.isInteger(d.runs) && Number.isFinite(d.success)],
  ["posts", d => ["Share2", "Users", "Hash", "Globe"].includes(d.platform) &&
    text(d.content) && text(d.time) && text(d.status)],
  ["seo", d => text(d.analyzedUrl) && Array.isArray(d.checks) && Array.isArray(d.issues)],
]);

router.post("/:kind", async (req, res) => {
  const { kind } = req.params;
  const data = req.body;
  if (!data || !valid.get(kind)?.(data)) return res.sendStatus(400);
  const record = await Record.create({ owner: req.user.id, kind, data });
  res.status(201).json({ id: record.id });
});

module.exports = router;
