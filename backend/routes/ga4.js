const router = require("express").Router();
const mongoose = require("mongoose");
const crypto = require("node:crypto");
const { protect } = require("../middleware/authMiddleware");

const Link = mongoose.model("AnalyticsLink", new mongoose.Schema({
  _id: String, token: String, property: String
}));
const Flow = mongoose.model("AnalyticsFlow", new mongoose.Schema({
  _id: String, owner: String, verifier: String, expires: {type: Date, expires: 0}
}));
const scope = "https://www.googleapis.com/auth/analytics.readonly";
const random = () => crypto.randomBytes(32).toString("base64url");
const digest = value => crypto.createHash("sha256").update(value).digest("base64url");
const path = "/api/ga4/callback";
const secure = process.env.NODE_ENV === "production";
const redirect_uri = (secure ? "https://ignite-ai-marketing.onrender.com" : "http://localhost:5173") + path;
const cookie = {httpOnly:true, secure, sameSite:"lax", path};
const key = () => Buffer.from(process.env.GA4_TOKEN_KEY || "", "base64");
const configured = () => Boolean(process.env.GA4_CLIENT_ID && process.env.GA4_CLIENT_SECRET && key().length === 32);

function seal(owner, value) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm",key(),iv);
  cipher.setAAD(Buffer.from(owner));
  const body = Buffer.concat([cipher.update(value,"utf8"),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),body]).toString("base64");
}
function open(link) {
  const b = Buffer.from(link.token,"base64");
  const decipher = crypto.createDecipheriv("aes-256-gcm",key(),b.subarray(0,12));
  decipher.setAAD(Buffer.from(link._id));
  decipher.setAuthTag(b.subarray(12,28));
  return Buffer.concat([decipher.update(b.subarray(28)),decipher.final()]).toString();
}

async function google(url, options) {
  const response = await fetch(url,{...options,signal:AbortSignal.timeout(12000)});
  if (!response.ok) throw Error("Google request failed");
  return response.json();
}
function tokens(fields) {
  return google("https://oauth2.googleapis.com/token",{
    method:"POST",body:new URLSearchParams({
      client_id:process.env.GA4_CLIENT_ID,client_secret:process.env.GA4_CLIENT_SECRET,...fields
    })
  });
}
async function accessToken(link) {
  const auth = await tokens({grant_type:"refresh_token",refresh_token:open(link)});
  return auth.access_token;
}
async function properties(link) {
  const access = await accessToken(link);
  const items = [];
  let page = "";
  do {
    const url = new URL("https://analyticsadmin.googleapis.com/v1beta/accountSummaries");
    url.searchParams.set("pageSize","200");
    if (page) url.searchParams.set("pageToken",page);
    const data = await google(url,{headers:{Authorization:"Bearer "+access}});
    for (const account of data.accountSummaries || [])
      for (const p of account.propertySummaries || [])
        items.push({id:p.property,name:p.displayName,account:account.displayName});
    page = data.nextPageToken;
  } while (page);
  return items;
}

router.use((req,res,next)=>{
  res.set({"Cache-Control":"no-store","Referrer-Policy":"no-referrer"});
  next();
});
router.get("/callback",async(req,res)=>{
  const fail = () => res.redirect("/?ga4=failed");
  const {state,code} = req.query;
  const browser = (req.headers.cookie || "").split(/; */).find(v=>v.startsWith("ga4flow="))?.slice(8);
  if (!configured() || !browser || typeof state !== "string" || digest(browser)!==state) return fail();
  res.clearCookie("ga4flow",cookie);
  try {
    const flow = await Flow.findOneAndDelete({_id:state,expires:{$gt:new Date()}});
    if (!flow || typeof code!=="string") return fail();
    const result = await tokens({code,redirect_uri,grant_type:"authorization_code",code_verifier:flow.verifier});
    if (!result.refresh_token || !result.scope?.split(" ").includes(scope)) return fail();
    await Link.updateOne({_id:flow.owner},{$set:{token:seal(flow.owner,result.refresh_token),property:null}},{upsert:true});
    res.redirect("/?ga4=linked");
  } catch { return fail(); }
});

router.use(protect);
router.get("/",async(req,res)=>{
  const link = await Link.findById(req.user.id);
  res.json({configured:configured(),linked:!!link,property:link?.property || null});
});
router.delete("/",async(req,res)=>{
  await Flow.deleteMany({owner:req.user.id});
  await Link.deleteOne({_id:req.user.id});
  res.sendStatus(204);
});
router.use((req,res,next)=>configured()?next():res.status(503).json({message:"Google Analytics setup is pending."}));
router.post("/connect",async(req,res)=>{
  const nonce = random(), state = digest(nonce), verifier = random();
  await Flow.create({_id:state,owner:req.user.id,verifier,expires:new Date(Date.now()+600000)});
  res.cookie("ga4flow",nonce,{...cookie,maxAge:600000});
  const params = new URLSearchParams({client_id:process.env.GA4_CLIENT_ID,redirect_uri,scope,state,
    response_type:"code",access_type:"offline",prompt:"select_account consent",
    code_challenge:digest(verifier),code_challenge_method:"S256"});
  res.json({url:"https://accounts.google.com/o/oauth2/v2/auth?"+params});
});
const reports=require("../services/ga4Reports");
async function loadReport(link,range) {
  return reports.fetchReports(link.property,await accessToken(link),range);
}
router.loadReport=loadReport;
async function report(req,res) {
  const {start,end,property} = req.method==="GET"?req.query:req.body || {};
  const range=reports.dateRange(start,end);
  if(!range) return res.status(400).json({message:"Choose up to 366 valid days."});
  const link=await Link.findById(req.user.id);
  if(!link?.property || link.property!==property)
    return res.status(409).json({message:"Select your GA4 property again."});
  let data;
  try {
    data=await loadReport(link,range);
  } catch(e) {
    const message=e.status===429?"Google quota reached. Try later.":
      e.status===403?"Check GA4 property permissions and Analytics Data API access.":
      "Cannot load GA4 reports. Retry or reconnect Google.";
    return res.status(e.status===429?429:502).json({message});
  }
  if(req.method==="GET") return res.json(data);
  if(!data.summary?.sessions) return res.status(422).json({message:"Waiting for session data."});
  try {
    const advice=await reports.recommend(data.summary,data.currency);
    if(!advice?.trim()) throw Error();
    res.json({advice});
  } catch {res.status(502).json({message:"AI recommendations unavailable. Retry later."});}
}
router.get("/report",report);
router.post("/recommendations",report);
router.use(async(req,res,next)=>{
  const link = await Link.findById(req.user.id);
  if (!link) return res.sendStatus(404);
  try {
    req.optionsGA = await properties(link);
    req.linkGA = link;
    next();
  } catch {res.status(502).json({message:"Cannot load GA4 properties. Check access or reconnect."});}
});
router.get("/properties",(req,res)=>res.json(req.optionsGA));
router.put("/property",async(req,res)=>{
  const property = req.optionsGA.find(p=>p.id===req.body?.id);
  if (!property) return res.sendStatus(403);
  const result = await Link.updateOne({_id:req.user.id,token:req.linkGA.token},{$set:{property:property.id}});
  res.sendStatus(result.matchedCount?204:409);
});
router.use((err,req,res,next)=>{
  if (res.headersSent) return next(err);
  res.status(500).json({message:"Analytics connection unavailable."});
});
module.exports = router;
