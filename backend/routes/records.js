const router = require("express").Router();
const Record = require("../models/MarketingRecord");
const { protect } = require("../middleware/authMiddleware");

router.use(protect);
router.get("/summary/activity", async (req, res) => {
  const owner = Record.schema.path("owner").cast(req.user.id);
  const activity = await Record.aggregate([
    { $match: { owner } },
    { $group: { _id: "$kind", count: { $sum: 1 }, latest: { $max: "$createdAt" } } },
    { $sort: { latest: -1 } }
  ]);
  res.json({activity});
});

router.get("/summary/history", async (req, res) => {
  const { start, end } = req.query;
  const validDay = value => typeof value === "string" && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
  if (!validDay(start) || !validDay(end) || end < start || end > new Date().toISOString().slice(0,10))
    return res.status(400).json({ message: "Invalid UTC date range" });

  const from = Date.parse(start);
  const until = Date.parse(end) + 86400000;
  const owner = Record.schema.path("owner").cast(req.user.id);
  const [report] = await Record.aggregate([
    { $match: { owner, createdAt: { $gte: new Date(from - (until - from)), $lt: new Date(until) } } },
    { $facet: {
      daily: [
        { $group: { _id: { day: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, kind: "$kind" }, count: { $sum: 1 } } }
      ],
      recent: [
        { $match: { createdAt: { $gte: new Date(from) } } },
        { $sort: { createdAt: -1 } }, { $limit: 8 },
        { $project: { kind: 1, createdAt: 1 } }
      ]
    } }
  ]);
  res.json(report);
});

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
  ["workflows", d => (d.action === undefined || (d.action === "social-draft" && ["Share2","Users","Hash","Globe"].includes(d.platform))) && text(d.name) && text(d.trigger) && Number.isInteger(d.steps) &&
    typeof d.active === "boolean" && Number.isInteger(d.runs) && Number.isFinite(d.success)],
  ["posts", d => ["Share2", "Users", "Hash", "Globe"].includes(d.platform) &&
    text(d.content) && text(d.time) && text(d.status)],
  ["competitors", d => Array.isArray(d.sites) && d.sites.length >= 2 && d.sites.length <= 4 &&
    d.sites.every(s => text(s?.final) && s.metrics && typeof s.metrics === "object")],
  ["seo", d => text(d.analyzedUrl) && Array.isArray(d.checks) && Array.isArray(d.issues)],
]);

router.post("/:kind", async (req, res) => {
  const { kind } = req.params;
  const data = req.body;
  if (!data || !valid.get(kind)?.(data)) return res.sendStatus(400);
  const record = await Record.create({ owner: req.user.id, kind, data });
  res.status(201).json({ id: record.id });
});

router.patch("/:kind/:id", async (req, res) => {
  const { kind, id } = req.params;
  if (!/^[a-f0-9]{24}$/i.test(id)) return res.sendStatus(400);
  let update;
  if (kind === "workflows" && typeof req.body?.active === "boolean") {
    update = { "data.active": req.body.active };
  } else if (kind === "posts" && valid.get(kind)(req.body ?? {})) {
    const { platform, time, content, status } = req.body;
    update = { "data.platform": platform, "data.time": time, "data.content": content, "data.status": status };
  } else return res.sendStatus(400);
  const row = await Record.findOneAndUpdate(
    { _id: id, owner: req.user.id, kind }, { $set: update }, { new: true }
  );
  if (!row) return res.sendStatus(404);
  res.json({ id: row.id, data: row.data });
});

module.exports = router;
