const router = require("express").Router();
const User = require("../models/User");
const mongoose = require("mongoose");
const { Event, Minute } = require("../services/telemetry");
const { owner } = require("../middleware/owner");
const { dateRange } = require("../services/ga4Reports");
const day = 86400000;
function dates(q) {
  if (!dateRange(q.start, q.end)) return null;
  return { $gte: new Date(q.start), $lt: new Date(Date.parse(q.end) + day) };
}
const group = (id) => ({ $group: { _id: id, count: { $sum: 1 } } });
const byDay = (field) => ({
  $dateToString: { format: "%Y-%m-%d", date: field },
});
const features = [
  "campaigns",
  "content",
  "keywords",
  "seo",
  "insights",
  "posts",
  "workflows",
  "competitors",
  "ga4",
];
const usage = {
  feature: { $in: features },
  status: { $lt: 400 },
  actor: { $exists: true },
};
async function overview(at) {
  const length = at.$lt - at.$gte;
  const prior = { $gte: new Date(+at.$gte - length), $lt: at.$gte };
  const [total, joins, previous, stats, recent, active] = await Promise.all([
    User.countDocuments(),
    User.aggregate([{ $match: { createdAt: at } }, group(byDay("$createdAt"))]),
    User.countDocuments({ createdAt: prior }),
    Event.aggregate([
      { $match: { at } },
      {
        $facet: {
          daily: [{ $match: usage }, group(byDay("$at"))],
          features: [
            { $match: usage },
            group("$feature"),
            { $sort: { count: -1 } },
          ],
          hourly: [{ $match: usage }, group({ $hour: "$at" })],
          active: [
            {
              $match: {
                actor: { $exists: true },
                feature: { $ne: "admin" },
                status: { $lt: 400 },
              },
            },
            group("$actor"),
            { $count: "n" },
          ],
          totals: [
            {
              $group: {
                _id: null,
                calls: { $sum: "$calls" },
                input: { $sum: "$input" },
                output: { $sum: "$output" },
                failed: { $sum: "$failed" },
                usd: { $sum: "$usd" },
                priced: {
                  $sum: { $cond: [{ $isNumber: "$usd" }, "$calls", 0] },
                },
                errors: { $sum: { $cond: [{ $gte: ["$status", 500] }, 1, 0] } },
                ms: { $avg: "$ms" },
              },
            },
          ],
          security: [
            {
              $match: {
                $or: [{ feature: "admin" }, { status: { $gte: 400 } }],
              },
            },
            { $sort: { at: -1 } },
            { $limit: 40 },
          ],
        },
      },
    ]),
    Event.find({ at }).sort({ at: -1 }).limit(30).lean(),
    Event.distinct("actor", {
      at: { $gt: new Date(Date.now() - 300000) },
      status: { $lt: 400 },
      feature: { $ne: "admin" },
    }),
  ]);
  const s = stats[0];
  const actors = await User.find({
    _id: { $in: recent.map((r) => r.actor).filter(Boolean) },
  })
    .select("name")
    .lean();
  const series = [];
  for (let t = +at.$gte; t < +at.$lt; t += day) {
    const date = new Date(t).toISOString().slice(0, 10);
    const value = (rows) => rows.find((x) => x._id === date)?.count || 0;
    series.push({ date, signups: value(joins), actions: value(s.daily) });
  }
  return {
    total,
    series,
    previous,
    signups: joins.reduce((n, v) => n + v.count, 0),
    active: s.active[0]?.n || 0,
    now: active.length,
    features: s.features,
    hourly: s.hourly,
    security: s.security,
    api: s.totals[0] || {},
    health: {
      uptime: Math.floor(process.uptime()),
      memory: Math.round(process.memoryUsage().rss / 1048576),
      database: mongoose.connection.readyState === 1,
    },
    recent: recent.map((e) => ({
      ...e,
      name:
        actors.find((a) => String(a._id) === e.actor)?.name ||
        "System / unknown",
    })),
  };
}
router.get("/overview", async (req, res) => {
  const at = dates(req.query);
  if (!at) return res.sendStatus(400);
  res.json(await overview(at));
});
router.get("/users", async (req, res) => {
  const search = String(req.query.q || "")
    .trim()
    .slice(0, 80)
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(search, "i");
  const page = Math.max(0, Number.parseInt(req.query.page) || 0);
  res.json(
    await User.find({ $or: [{ name: pattern }, { email: pattern }] })
      .select("name email createdAt lastLogin suspended")
      .sort({ _id: -1 })
      .skip(page * 25)
      .limit(25)
      .lean(),
  );
});
router.get("/users/:id/time", async (req, res) => {
  const at = dates(req.query);
  if (!at || !mongoose.isObjectIdOrHexString(req.params.id))
    return res.sendStatus(400);
  res.json(
    await Minute.aggregate([
      { $match: { actor: req.params.id, at } },
      group("$feature"),
      { $sort: { count: -1 } },
    ]),
  );
});
router.get("/users/:id", async (req, res) => {
  const at = dates(req.query);
  if (!at || !mongoose.isObjectIdOrHexString(req.params.id))
    return res.sendStatus(400);
  res.json(
    await Event.find({ actor: req.params.id, at })
      .sort({ at: -1 })
      .limit(100)
      .lean(),
  );
});
router.patch("/users/:id", async (req, res) => {
  const id = req.params.id,
    suspended = req.body?.suspended;
  if (!/^[a-f0-9]{24}$/.test(id) || owner(id) || typeof suspended !== "boolean")
    return res.sendStatus(400);
  const log = await Event.create({
    actor: req.user.id,
    target: id,
    feature: "admin",
    action: suspended ? "Suspend" : "Reactivate",
    status: 102,
  });
  res.locals.audited = true;
  const result = await User.updateOne({ _id: id }, { $set: { suspended } });
  log.status = result.matchedCount ? 200 : 404;
  await log.save();
  res.sendStatus(log.status);
});
router.get("/traffic", async (req, res) => {
  const range = dateRange(req.query.start, req.query.end);
  if (!range) return res.sendStatus(400);
  const link = await mongoose.model("AnalyticsLink").findById(req.user.id);
  if (
    !link ||
    link.property !==
      (process.env.PLATFORM_GA4_PROPERTY || "properties/571693980")
  )
    return res.status(409).json({
      message: "Connect the Ignite AI GA4 property in your owner workspace.",
    });
  try {
    res.json(await require("./ga4").loadReport(link, range));
  } catch {
    res.status(502).json({ message: "Check GA4 access or reconnect." });
  }
});
router.post("/insights", async (req, res) => {
  const at = dates(req.body || {});
  if (!at) return res.sendStatus(400);
  const { signups, active, features, previous, api } = await overview(at);
  if (!active && !signups)
    return res.status(422).json({ message: "Waiting for activity." });
  const totals = {
    signups,
    active,
    features,
    previousSignups: previous,
    calls: api.calls,
    failed: api.failed,
  };
  const system =
    "Suggest two measurable experiments for Ignite AI based only on these aggregate platform actions. Previous means preceding equal period. No revenue claims, inferred user segments or invented numbers. Under 100 words.";
  try {
    res.json({
      advice: await require("../services/aiService").generateAIContent(
        JSON.stringify(totals),
        { system },
      ),
    });
  } catch {
    res.status(503).json({ message: "AI unavailable. Check Groq setup." });
  }
});
router.use((err, req, res, next) =>
  res.headersSent
    ? next(err)
    : res.status(503).json({ message: "Owner report unavailable" }),
);
module.exports = router;
