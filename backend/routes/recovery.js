const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const router = require("express").Router();
const { rateLimit } = require("express-rate-limit");
const digest = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");
const limiter = (limit) =>
  rateLimit({
    limit,
    windowMs: 15 * 60000,
    standardHeaders: true,
    legacyHeaders: false,
  });
const delivery = {
  async send(email, link) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(12000),
      headers: {
        Authorization: "Bearer " + process.env.RESEND_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.RESET_EMAIL_FROM,
        to: [email],
        subject: "Reset your Ignite AI password",
        text:
          "Use this one-time link within 15 minutes to choose a new password. If you did not request this, ignore this email.\n\n" +
          link,
      }),
    });
    if (!response.ok) throw Error("Delivery unavailable");
  },
};
router.delivery = delivery;
async function sendLink(email, origin) {
  const token = crypto.randomBytes(32).toString("base64url");
  const hash = digest(token);
  const user = await User.findOneAndUpdate(
    {
      email,
      suspended: { $ne: true },
      $or: [
        { resetSentAt: { $exists: false } },
        { resetSentAt: { $lt: new Date(Date.now() - 60000) } },
      ],
    },
    {
      $set: {
        resetHash: hash,
        resetSentAt: new Date(),
        resetUntil: new Date(Date.now() + 900000),
      },
    },
  ).select("_id");
  if (!user) return;
  try {
    await delivery.send(email, origin + "/reset-password#" + token);
  } catch {
    await User.updateOne(
      { _id: user._id, resetHash: hash },
      { $unset: { resetHash: 1, resetSentAt: 1, resetUntil: 1 } },
    );
    console.error("Password reset delivery failed. Check sender settings.");
  }
}
router.post("/forgot-password", limiter(10), async (req, res) => {
  const email =
    typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
  if (
    email.length > 254 ||
    !/^[-a-z0-9._+%]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)
  )
    return res.status(400).json({ message: "Enter a valid email address." });
  const origin =
    process.env.NODE_ENV === "production"
      ? "https://ignite-ai-marketing.onrender.com"
      : "http://localhost:5173";
  if (!process.env.RESEND_API_KEY || !process.env.RESET_EMAIL_FROM)
    return res
      .status(503)
      .json({
        message: "Password reset email is not configured. Contact support.",
      });
  res
    .status(202)
    .json({
      message:
        "If an eligible account exists, check your inbox and spam folder for a link valid for 15 minutes.",
    });
  sendLink(email, origin).catch(() =>
    console.error("Password recovery unavailable"),
  );
});
router.post("/reset-password", limiter(20), async (req, res) => {
  const { token, password } = req.body || {};
  const invalid = () =>
    res
      .status(400)
      .json({
        message: "This link is invalid or expired. Request a new link.",
      });
  if (typeof token !== "string" || !/^[-_a-zA-Z0-9]{43}$/.test(token))
    return invalid();
  if (
    typeof password !== "string" ||
    password.length < 10 ||
    Buffer.byteLength(password) > 72
  )
    return res
      .status(400)
      .json({ message: "Use at least 10 characters and at most 72 bytes." });
  const resetHash = digest(token);
  const filter = () => ({
    resetHash,
    resetUntil: { $gt: new Date() },
    suspended: { $ne: true },
  });
  if (!(await User.exists(filter()))) return invalid();
  const hash = await bcrypt.hash(password, 10);
  const result = await User.updateOne(filter(), {
    $set: { password: hash },
    $inc: { sessionVersion: 1 },
    $unset: { resetHash: 1, resetSentAt: 1, resetUntil: 1 },
  });
  if (!result.modifiedCount) return invalid();
  res.json({ message: "Password changed. Sign in with your new password." });
});
router.use((error, req, res, next) =>
  res.headersSent
    ? next(error)
    : res.status(503).json({ message: "Recovery temporarily unavailable." }),
);
module.exports = router;
