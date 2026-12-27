const ai = require("../services/aiService");
const Record = require("../models/MarketingRecord");

async function generateContent(req, res) {
  const { prompt, topic, contentType } = req.body ?? {};
  if (typeof prompt !== "string" || !prompt.trim()) return res.sendStatus(400);
  try {
    const content = await ai.generateAIContent(prompt);
    res.locals.generatedType=["blog","email","social","ad"].includes(contentType)?contentType:"other"
    let saved = true;
    try {
      await Record.create({ owner: req.user.id, kind: "content", data: { topic, contentType, content } });
    } catch {
      saved = false;
      console.error("Could not save generated content");
    }
    let drafts = 0;
    let workflowError = false;
    if (saved) {
      try {
        const rules = await Record.find({
          owner: req.user.id, kind: "workflows", "data.active": true,
          "data.trigger": "Content generated", "data.action": "social-draft"
        }).limit(100).lean();
        for (const rule of rules) {
          await Record.create({ owner: req.user.id, kind: "posts", data: {
            platform: rule.data.platform, content, status: "draft", time: new Date().toISOString()
          } });
          drafts++;
          await Record.updateOne({ _id: rule._id, owner: req.user.id, kind: "workflows" },
            { $inc: { "data.runs": 1 }, $set: { "data.success": 100 } });
        }
      } catch {
        workflowError = true;
      }
    }
    res.json({ success: true, content, saved, drafts, workflowError });
  } catch {
    res.status(502).json({ success: false, message: "Groq content generation failed" });
  }
}

module.exports = { generateContent };
