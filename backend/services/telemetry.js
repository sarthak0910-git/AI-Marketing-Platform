const mongoose = require("mongoose");
const { AsyncLocalStorage } = require("node:async_hooks");
const Minute = mongoose.model(
  "ActiveMinute",
  new mongoose.Schema({
    _id: String,
    actor: { type: String, index: true },
    feature: String,
    at: { type: Date, expires: 90 * 86400 },
  }),
);
async function minute(req, res) {
  const feature = req.body?.feature;
  if (
    ![
      "seo",
      "keywords",
      "content",
      "social",
      "analytics",
      "competitors",
      "automation",
      "recommendations",
      "platform",
    ].includes(feature)
  )
    return res.sendStatus(400);
  const actor = req.user.id;
  const bucket = Math.floor(Date.now() / 60000);
  await Minute.updateOne(
    { _id: actor + "-" + bucket },
    { $set: { actor, feature, at: new Date(bucket * 60000) } },
    { upsert: true },
  );
  res.sendStatus(204);
}
const pending = new Set();
const flush = () => Promise.all([...pending]);
const context = new AsyncLocalStorage();
const Event = mongoose.model(
  "PlatformEvent",
  new mongoose.Schema({
    actor: { type: String, index: true },
    target: String,
    action: String,
    contentType: String,
    feature: String,
    status: Number,
    ms: Number,
    calls: Number,
    failed: Number,
    input: Number,
    output: Number,
    usd: Number,
    at: { type: Date, default: Date.now, expires: 400 * 86400 },
  }),
);
function observe(req, res, next) {
  const start = Date.now();
  const metrics = { calls: 0, failed: 0, input: 0, output: 0 };
  const [area, operation] = req.path.split("/").slice(1);
  const known = [
    "auth",
    "admin",
    "content",
    "keywords",
    "seo",
    "insights",
    "records",
    "ga4",
    "billing",
  ];
  if (!known.includes(area)) return next();
  const feature =
    area === "records" &&
    [
      "campaigns",
      "seo",
      "keywords",
      "content",
      "posts",
      "workflows",
      "competitors",
      "insights",
    ].includes(operation)
      ? operation
      : area;
  res.once("finish", () => {
    if (
      mongoose.connection.readyState !== 1 ||
      (!req.route && area !== "admin") ||
      res.locals.audited
    )
      return;
    const action = req.method + " " + area + (req.route?.path || "/denied");
    const actor = res.locals.actor || req.user?.id;
    if (!actor && area !== "auth" && area !== "admin" && res.statusCode < 500)
      return;
    if (
      req.method === "GET" &&
      res.statusCode < 400 &&
      !(area === "ga4" && operation === "report")
    )
      return;
    const write = Event.create({
      actor,
      contentType: res.locals.generatedType,
      feature,
      action,
      status: res.statusCode,
      ms: Date.now() - start,
      ...metrics,
    }).catch(() => console.error("Activity write failed"));
    pending.add(write);
    write.finally(() => pending.delete(write));
  });
  context.run(metrics, next);
}
async function measure(fn) {
  const m = context.getStore();
  if (!m) return fn();
  m.calls++;
  try {
    const result = await fn();
    const { prompt_tokens: i = 0, completion_tokens: o = 0 } =
      result.usage || {};
    m.input += i;
    m.output += o;
    const a = Number(process.env.GROQ_INPUT_USD_PER_MILLION),
      b = Number(process.env.GROQ_OUTPUT_USD_PER_MILLION);
    if (
      process.env.GROQ_INPUT_USD_PER_MILLION?.trim() &&
      process.env.GROQ_OUTPUT_USD_PER_MILLION?.trim() &&
      Number.isFinite(a) &&
      Number.isFinite(b) &&
      a >= 0 &&
      b >= 0 &&
      result.usage
    )
      m.usd = (m.usd || 0) + (a * i + b * o) / 1e6;
    return result;
  } catch (e) {
    m.failed++;
    throw e;
  }
}
module.exports = { Event, measure, observe, flush, Minute, minute };
