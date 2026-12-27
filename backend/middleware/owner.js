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
function localPassword(req) {
  return (
    ["development", undefined].includes(process.env.NODE_ENV) &&
    process.env.LOCAL_OWNER_PASSWORD_ONLY === "true" &&
    !process.env.OWNER_TOTP_SECRET &&
    !process.env.RENDER &&
    ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress)
  );
}
function issue(req, id, local) {
  return jwt.sign(
    { sub: id, session: session(req), local },
    process.env.JWT_SECRET,
    { audience: "ignite-admin", expiresIn: "15m" },
  );
}
function loginTicket(req, id, token) {
  if (owner(id) && localPassword(req))
    return issue({ headers: { authorization: "Bearer " + token } }, id, true);
}
async function unlock(req, res) {
  const { password, code } = req.body || {};
  const secret = process.env.OWNER_TOTP_SECRET;
  if (!owner(req.user.id)) return denied(res);
  const local = localPassword(req);
  if (!local && (!secret || !/^[A-Z2-7]{32,}$/.test(secret)))
    return res
      .status(503)
      .json({ message: "Owner authenticator not configured" });
  if (
    typeof password !== "string" ||
    (!local && (typeof code !== "string" || !/^\d{6}$/.test(code)))
  )
    return denied(res);
  const user = await User.findById(req.user.id);
  if (
    !user ||
    user.suspended ||
    !(await bcrypt.compare(password, user.password))
  )
    return denied(res);
  if (local) return res.json({ ticket: issue(req, req.user.id, true) });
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
  res.json({ ticket: issue(req, req.user.id, false) });
}
function gate(req, res, next) {
  if (!owner(req.user.id)) return denied(res);
  try {
    const proof = jwt.verify(
      req.get("X-Owner-Ticket"),
      process.env.JWT_SECRET,
      { audience: "ignite-admin", algorithms: ["HS256"] },
    );
    if (proof.local && !localPassword(req)) return denied(res);
    if (proof.sub !== req.user.id || proof.session !== session(req))
      return denied(res);
  } catch {
    return denied(res);
  }
  next();
}
module.exports = { owner, gate, unlock, limit, localPassword, loginTicket };
