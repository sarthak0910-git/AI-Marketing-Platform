const jwt = require("jsonwebtoken");
const crypto = require("node:crypto");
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
function loginTicket(id, token) {
  if (!owner(id)) return;
  return jwt.sign(
    { sub: id, session: session({ headers: { authorization: "Bearer " + token } }) },
    process.env.JWT_SECRET,
    { audience: "ignite-admin", expiresIn: "15m" },
  );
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
module.exports = { owner, gate, limit, loginTicket };
