const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  kind: { type: String, enum: ["content", "seo", "campaigns", "workflows", "posts", "keywords", "competitors", "insights"], required: true },
  data: { type: mongoose.Schema.Types.Mixed, required: true },
}, { timestamps: true });

schema.index({ owner: 1, kind: 1, createdAt: -1 });
module.exports = mongoose.model("MarketingRecord", schema);
