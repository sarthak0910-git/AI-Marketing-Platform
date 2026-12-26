const OTPAuth = require("otpauth");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const crypto = require("node:crypto");
const User = require("../models/User");
const { rateLimit } = require("express-rate-limit");
const limit = (n) =>
  rateLimit({
    windowMs: 600000,
    limit: n,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
  });
const owner = (id) =>
  typeof id === "string" &&
  /^[a-f0-9]{24}$/.test(id) &&
  id === process.env.OWNER_USER_ID;
const session = (req) =>
  crypto.createHash("sha256").update(req.headers.authorization).digest("hex");
const denied = (res) =>
  res.status(403).json({ message: "Owner verification required" });
async function unlock(req, res) {
  const { password, code } = req.body || {};
  const secret = process.env.OWNER_TOTP_SECRET;
  if (!owner(req.user.id)) return denied(res);
  if (!secret || !/^[A-Z2-7]{32,}$/.test(secret))
    return res
      .status(503)
      .json({ message: "Owner authenticator not configured" });
  if (
    !owner(req.user.id) ||
    typeof password !== "string" ||
    typeof code !== "string" ||
    !/^\d{6}$/.test(code)
  )
    return denied(res);
  const user = await User.findById(req.user.id);
  if (
    !user ||
    user.suspended ||
    !(await bcrypt.compare(password, user.password))
  )
    return denied(res);
  const now = Date.now();
  const delta = new OTPAuth.TOTP({ secret }).validate({
    token: code,
    timestamp: now,
    window: 1,
  });
  if (delta === null) return denied(res);
  const step = Math.floor(now / 30000) + delta;
  const result = await User.updateOne(
    {
      _id: user._id,
      suspended: { $ne: true },
      $or: [{ otpStep: { $exists: false } }, { otpStep: { $lt: step } }],
    },
    { $set: { otpStep: step } },
  );
  if (!result.modifiedCount) return denied(res);
  res.json({
    ticket: jwt.sign(
      { sub: req.user.id, session: session(req) },
      process.env.JWT_SECRET,
      { audience: "ignite-admin", expiresIn: "15m" },
    ),
  });
}
function gate(req, res, next) {
  if (!owner(req.user.id)) return denied(res);
  try {
    const proof = jwt.verify(
      req.get("X-Owner-Ticket"),
      process.env.JWT_SECRET,
      { audience: "ignite-admin", algorithms: ["HS256"] },
    );
    if (proof.sub !== req.user.id || proof.session !== session(req))
      return denied(res);
  } catch {
    return denied(res);
  }
  next();
}
module.exports = { owner, gate, unlock, limit };
