const path    = require("path");
const express  = require("express");
const cors     = require("cors");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const connectDB      = require("./config/db");
const authRoutes     = require("./routes/authRoutes");
const contentRoutes  = require("./routes/contentRoutes");

// ─── DB ──────────────────────────────────────────────────────────────────────
if (require.main === module) connectDB();

const app  = express();
const PORT = process.env.PORT || 5000;
const isProd = process.env.NODE_ENV === "production";

// ─── CORS ────────────────────────────────────────────────────────────────────
// In production the frontend is served from the same Express process,
// so same-origin requests need no CORS header.  If you ever split them
// again, set CLIENT_URL to the frontend origin.
const corsOptions = isProd
  ? {
      origin: process.env.CLIENT_URL || true, // true = mirror the request origin
      credentials: true,
    }
  : { origin: "*" };                           // permissive in dev

app.use(cors(corsOptions));
app.use(express.json());
app.use("/api",require("./services/telemetry").observe)
const {owner,limit,gate,unlock,localPassword}=require("./middleware/owner")
const {protect}=require("./middleware/authMiddleware")
app.use("/api/admin", (req,res,next)=>{res.set("Cache-Control","no-store");next()},protect)
app.post("/api/activity/minute",protect,require("./services/telemetry").minute)
app.get("/api/admin/access",(req,res)=>res.json({owner:owner(req.user.id),passwordOnly:owner(req.user.id)&&localPassword(req)}))
app.post("/api/admin/unlock",limit(6),unlock)
app.use("/api/admin",gate,require("./routes/admin"))

// ─── API ROUTES ──────────────────────────────────────────────────────────────
app.use("/api/auth",    authRoutes);
app.use("/api/content", contentRoutes);

app.use("/api/insights", require("./routes/insights"));
app.use("/api/keywords", require("./routes/keywords"));
app.use("/api/seo", require("./routes/seo"));
app.use("/api/ga4", require("./routes/ga4"));
app.use("/api/records", require("./routes/records"));
app.use("/api", (req, res) => res.sendStatus(404));

// ─── STATIC FRONTEND (production only) ───────────────────────────────────────
// Vite builds the React app into <repo-root>/dist.
// backend/server.js sits one level inside, so ../dist resolves correctly.
if (isProd) {
  const distPath = path.join(__dirname, "..", "dist");

  app.use(express.static(distPath));

  // React Router catch-all — must come AFTER all API routes
  app.get("/{*path}", (req, res) => {
    res.sendFile("index.html", { root: distPath });
  });
} else {
  // Dev: Vite runs on its own port; just keep a health-check route
  app.get("/", (req, res) => {
    res.json({ success: true, message: "AI Marketing Backend Running 🚀" });
  });
}

// ─── START ───────────────────────────────────────────────────────────────────
module.exports = app;
if (require.main === module) app.listen(PORT, () => {
  console.log(`Server running in ${isProd ? "production" : "development"} mode on port ${PORT}`);
});