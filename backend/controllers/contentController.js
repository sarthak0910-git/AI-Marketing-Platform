const { generateAIContent } = require("../services/aiService");
const Record = require("../models/MarketingRecord");

async function generateContent(req, res) {
  const { prompt, topic, contentType } = req.body ?? {};
  if (typeof prompt !== "string" || !prompt.trim()) return res.sendStatus(400);
  try {
    const content = await generateAIContent(prompt);
    let saved = true;
    try {
      await Record.create({ owner: req.user.id, kind: "content", data: { topic, contentType, content } });
    } catch {
      saved = false;
      console.error("Could not save generated content");
    }
    res.json({ success: true, content, saved });
  } catch {
    res.status(502).json({ success: false, message: "Groq content generation failed" });
  }
}

module.exports = { generateContent };
