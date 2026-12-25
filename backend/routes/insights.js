const router = require("express").Router();
const mongoose = require("mongoose");
const Record = require("../models/MarketingRecord");
const { protect } = require("../middleware/authMiddleware");
const service = require("../services/insights");
const validId = mongoose.isObjectIdOrHexString;
const view = doc => doc && ({ id: String(doc._id), createdAt:doc.createdAt, ...doc.data });

router.use(protect);
router.get("/", async (req,res) => {
  const owner = req.user.id;
  const groups = await Promise.all(service.kinds.map(kind =>
    Record.find({owner,kind}).sort({createdAt:-1}).limit(10).select("kind data createdAt").lean()));
  const saved = await Record.find({owner,kind:"insights"}).sort({createdAt:-1}).limit(10).select("data createdAt").lean();
  res.json({ sources:groups.flat().map(service.summarize).filter(Boolean), plans:saved.map(view) });
});

router.post("/", async (req,res) => {
  const ids = req.body?.ids;
  if (!Array.isArray(ids) || !ids.length || ids.length>service.kinds.length || !ids.every(id=>typeof id==="string" && validId(id)))
    return res.status(400).json({ message:"Select saved reports first." });
  const records = await Record.find({ owner:req.user.id, kind:{$in:service.kinds}, _id:{$in:ids} }).lean();
  const sources = records.map(service.summarize).filter(Boolean);
  if (new Set(sources.map(s=>s.kind)).size !== ids.length)
    return res.status(400).json({ message:"Choose one available report per source." });
  let data;
  try {
    data = await service.planFor(sources);
  } catch {
    return res.status(502).json({message:"Groq could not return a complete plan. Your previous plan is unchanged. Please retry."});
  }
  const saved = await Record.create({owner:req.user.id,kind:"insights",data});
  res.status(201).json(view(saved));
});

router.patch("/:id/tasks/:index", async (req,res) => {
  const { id, index } = req.params;
  const status = req.body?.status;
  if (!validId(id) || !/^[0-7]$/.test(index) || !["suggested","planned","done"].includes(status)) return res.sendStatus(400);
  const field = "data.tasks."+index;
  const saved = await Record.findOneAndUpdate(
    { _id:id, owner:req.user.id, kind:"insights", [field]:{$exists:true} },
    { $set:{ [field+".status"]:status } }, { new:true }
  ).lean();
  if (!saved) return res.sendStatus(404);
  res.json(view(saved));
});

router.post("/chat", async (req,res) => {
  const { id, question, history=[] } = req.body || {};
  if (typeof question!=="string" || !question.trim() || question.length>800 ||
      !Array.isArray(history) || history.length>6 || (id != null && !validId(id))) return res.sendStatus(400);
  const saved = id ? await Record.findOne({owner:req.user.id,kind:"insights",_id:id}).lean() : null;
  if (id && !saved) return res.sendStatus(404);
  const turns = history.filter(m=>["user","assistant"].includes(m?.role) && typeof m.text==="string")
    .map(m=>({role:m.role,text:m.text.slice(0,1000)}));
  try {
    res.json({ text:await service.answer({question,history:turns,plan:saved?.data}) });
  } catch {
    res.status(502).json({message:"AI chat is unavailable. Please retry."});
  }
});
module.exports = router;
