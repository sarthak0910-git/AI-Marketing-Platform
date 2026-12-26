const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const { once } = require("node:events");

test("production routes, session enforcement and account isolation", async t => {
  process.env.NODE_ENV = "production";
  process.env.JWT_SECRET = "local-test-only";
  const User = require("./models/User");
  const Record = require("./models/MarketingRecord");
  const ai = require("./services/aiService");
  const rows = [];
  t.mock.method(User, "exists", async ({ _id }) => _id !== "deleted");
  t.mock.method(ai, "generateAIContent", async () => "example");
  t.mock.method(Record, "create", async row => {
    await new Record(row).validate();
    rows.push(row);
    return { id: String(rows.length) };
  });
  t.mock.method(Record, "find", filter => ({
    sort() { return this; }, limit() { return this; }, select() { return this; },
    lean() { return rows.filter(r => r.owner === filter.owner && r.kind === filter.kind); },
  }));
  const server = require("./server").listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  const id = "a".repeat(24);
  const token = (id, expiresIn = 60) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn });
  const request = (path, key, data) => fetch(url + path, {
    method: data ? "POST" : "GET",
    headers: { Authorization: key ? "Bearer " + key : "", "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  assert.equal((await request("/api/unknown")).status, 404);
  if (require("node:fs").existsSync("dist/index.html")) {
    const page = await request("/login");
    assert.equal(page.status, 200);
    assert.match(await page.text(), /id="root"/);
  }
  assert.equal((await request("/api/seo/page", null, {})).status, 401);
  assert.equal((await request("/api/seo/advice", null, {})).status, 401);
  assert.equal((await request("/api/seo/page", token(id), { url: "http://127.0.0.1" })).status, 422);
  assert.equal((await request("/api/seo/advice", token(id), { scores: [90,70,85], findings: [] })).status, 200);
  assert.equal((await request("/api/seo/strategy", null, {})).status, 401);
  assert.equal((await request("/api/seo/strategy", token(id), { pages: ["only one"] })).status, 400);
  assert.equal((await request("/api/seo/strategy", token(id), { pages: ["ours","rival"] })).status, 200);
  assert.equal((await request("/api/keywords", null, { query:"test" })).status, 401);
  assert.equal((await request("/api/keywords", token(id), { query:" " })).status, 400);
  const generate = "/api/content/generate-content";
  for (const key of [null, "invalid", token(id, -1), token("deleted")]) {
    assert.equal((await request(generate, key, { prompt: "test" })).status, 401);
  }
  assert.equal(rows.length, 0);
  const result = await request(generate, token(id), { prompt: "test" });
  assert.equal((await result.json()).saved, true);
  assert.equal(rows[0].data.content, "example");
  for (const [kind, data] of Object.entries({
    campaigns: { name: "Launch" },
    workflows: { name: "Hello", trigger: "Signup", steps: 1, active: true, runs: 0, success: 0 },
    posts: { platform: "Users", content: "Hello", time: "Tomorrow", status: "scheduled" },
    seo: { analyzedUrl: "https://example.org", checks: [], issues: [] },
  })) {
    const path = "/api/records/" + kind;
    assert.equal((await request(path, token(id), data)).status, 201);
    assert.equal((await (await request(path, token(id))).json()).records.length, 1);
    assert.equal((await (await request(path, token("b".repeat(24)))).json()).records.length, 0);
  }
});

test("social draft automation, owner-only edits, pause and activity counts", async t => {
  const Record = require("./models/MarketingRecord");
  const User = require("./models/User");
  process.env.JWT_SECRET = "local-test-only";
  t.mock.method(require("./services/aiService"), "generateAIContent", async () => "Example social draft");
  const owner = "a".repeat(24), other = "b".repeat(24);
  const rule = { _id:"c".repeat(24), owner, kind:"workflows", data:{
    active:true, trigger:"Content generated", platform:"Users", action:"social-draft", runs:0
  }};
  const rows = [rule];
  t.mock.method(User,"exists",async()=>true);
  t.mock.method(Record,"create",async row=>{
    await new Record(row).validate();
    rows.push({ ...row, _id:String(rows.length).padStart(24,"0") });
  });
  t.mock.method(Record,"find",filter=>({
    limit(){return this;},
    lean(){return rows.filter(row=>Object.entries(filter).every(([key,val])=>
      (key.startsWith("data.") ? row.data[key.slice(5)] : row[key]) === val));}
  }));
  t.mock.method(Record,"updateOne",async filter=>{
    assert.equal(filter.owner,owner);
    rule.data.runs++;
  });
  t.mock.method(Record,"findOneAndUpdate",async (filter,update)=>{
    const row=rows.find(r=>r._id===filter._id && r.owner===filter.owner && r.kind===filter.kind);
    if (!row) return null;
    for (const [key,value] of Object.entries(update.$set)) row.data[key.slice(5)]=value;
    return { id:row._id,data:row.data };
  });
  t.mock.method(Record,"aggregate",async pipeline=>{
    assert.equal(String(pipeline[0].$match.owner), owner);
    if (pipeline[1].$facet) {
      const range = pipeline[0].$match.createdAt;
      assert.equal(range.$gte.toISOString(),"2024-02-22T00:00:00.000Z");
      assert.equal(range.$lt.toISOString(),"2024-03-07T00:00:00.000Z");
      return [{daily:[],recent:[]}];
    }
    return [{_id:"posts",count:1}];
  });
  const server=require("./server").listen(0,"127.0.0.1");
  t.after(()=>server.close());
  await once(server,"listening");
  const send=(path,method,data,id=owner)=>fetch("http://127.0.0.1:"+server.address().port+"/api/"+path,{
    method, headers:{Authorization:"Bearer "+jwt.sign({id},process.env.JWT_SECRET),"Content-Type":"application/json"},
    body:JSON.stringify(data)
  });
  const run=async()=> (await send("content/generate-content","POST",{prompt:"test"})).json();
  assert.equal((await run()).drafts,1);
  assert.equal(rule.data.runs,1);
  const post=rows.find(r=>r.kind==="posts");
  assert.equal(post.data.status,"draft");
  const update={...post.data,content:"Edited",status:"scheduled",owner:other};
  const path="records/posts/"+post._id;
  assert.equal((await send(path,"PATCH",update,other)).status,404);
  assert.equal((await send(path,"PATCH",update)).status,200);
  assert.equal(post.data.content,"Edited");
  assert.equal(post.data.owner,undefined);
  assert.equal((await send("records/workflows/"+rule._id,"PATCH",{active:false})).status,200);
  assert.equal((await run()).drafts,0);
  const history = "records/summary/history?start=2024-02-29&end=";
  assert.deepEqual(await (await send(history+"2024-03-06","GET")).json(),{daily:[],recent:[]});
  for (const end of ["2024-02-30","2024-02-28","bad"])
    assert.equal((await send(history+end,"GET")).status,400);
  assert.equal((await send("records/summary/activity","GET")).status,200);
});

test("missing audits stay unknown and metrics use numeric values", async () => {
  const { parsePSI } = await import("../src/services/parsePSI.js");
  const report = parsePSI({ lighthouseResult: { audits: {
    hreflang: { score: 1 }, "meta-description": { score: 0 },
    "largest-contentful-paint": { numericValue: 2400, displayValue: "2,4 s" },
  } } });
  assert.equal(report.good.lcp, true);
  assert.equal(report.critical, 1);
  assert.equal(report.seoScore, null);
  assert.equal(report.checks.find(c => c.label === "Open Graph tags").pass, null);
  assert.equal(report.checks.find(c => c.label === "Core Web Vitals").pass, null);
});

test("source HTML, findings, recommendations input and multipage PDF", async () => {
  const { extractPage, publicURL } = require("./services/pageAudit");
  const { buildReport, adviceInput } = await import("../src/services/seoReport.js");
  const { parsePSI } = await import("../src/services/parsePSI.js");
  const { seoPdf } = await import("../src/services/seoPdf.js");
  for (const url of ["file:///a", "http://localhost", "https://10.1.2.3", "https://abc.org:8080"]) {
    assert.throws(() => publicURL(url));
  }
  const url = new URL("https://example.org/");
  const html = '<title>Test page</title><meta name="robots" content="noindex"><link rel="canonical" href="/a">' +
    '<h1>Welcome</h1><h2>Intro</h2><img alt=""><img src="/missing.png"><a href="/a">Page</a><a href="https://external.org">Link</a>';
  const page = extractPage({ body: Buffer.from(html), url, status: 200, headers: {}, hops: 0 });
  assert.equal(page.internal, 1);
  assert.equal(page.external, 1);
  assert.equal(page.canonical, "https://example.org/a");
  assert.equal(page.h1, "Welcome");
  assert.equal(page.missingAlt, 1);
  const base = parsePSI({ id: url.href, lighthouseResult: {} }, {});
  const report = buildReport(base, { ...page, checked: 1, broken: page.sample }, url.href);
  assert.ok(report.issues.every(issue => issue.impact && issue.solution));
  assert.ok(report.issues.some(issue => issue.title === "Noindex directive"));
  assert.ok(report.issues.some(issue => issue.title === "Broken internal links"));
  assert.ok(!JSON.stringify(adviceInput(report)).includes("example.org"));
  assert.equal(buildReport(base, null, url.href).rows.length, 0);
  const doc = seoPdf(report);
  assert.ok(doc.getNumberOfPages() >= 2);
  assert.ok(doc.output().startsWith("%PDF"));
});

test("SEO parser preserves page metadata and ignores hidden content", () => {
  const { extractPage } = require("./services/pageAudit");
  const html = '<meta charset="utf-8"><title>Caf&#233;</title><base href="/shop/">' +
    '<meta name="DESCRIPTION" content="Coffee"><meta name="viewport" content="width=device-width">' +
    '<meta property="og:title" content="A"><meta property="og:description" content="B">' +
    '<meta property="og:image" content="/cup.png"><link rel="alternate canonical" href="cup">' +
    '<script type="application/ld+json">{"@type":"Product"}</script>' +
    '<h2>Menu</h2><main><h1>Reusable <em>cup</em></h1><h2>Care</h2>' +
    '<div hidden><h1>Hidden</h1><a href="/skip">Skip</a><img src="/skip"></div>' +
    '<script>ignore this</script><img src="/cup.png?v=1"><a href="cup#top">Buy</a></main>';
  const page = extractPage({ body: Buffer.from(html), url: new URL("https://example.org/"),
    headers: {}, status: 200, hops: 0 });
  assert.equal(page.title, "Caf\u00e9");
  assert.equal(page.description, "Coffee");
  assert.ok(page.schema && page.viewport && page.openGraph);
  assert.deepEqual(page.topics, ["Reusable cup", "Care"]);
  assert.equal(page.words, 5);
  assert.equal(page.images, 1);
  assert.deepEqual(page.altExamples, ["/cup.png"]);
  assert.equal(page.canonical, "https://example.org/shop/cup");
  assert.deepEqual(page.sample, [page.canonical]);
});

test("keyword intent, historical metrics and complete months only", () => {
  const { intent, change, completeMonths } = require("./services/keywordResearch");
  const { keywordMetrics } = require("./services/keywordMetrics");
  assert.equal(intent("buy software"),"transactional");
  assert.equal(intent("best courses"),"commercial");
  assert.equal(intent("brand login"),"navigational");
  assert.equal(intent("how to buy"),"informational");
  const days = Array.from({length:28},(_,i)=>({timestamp:"202602"+String(i+1).padStart(2,"0")+"00",views:1}));
  assert.deepEqual(completeMonths(days),[{month:"2026-02",value:28}]);
  assert.deepEqual(completeMonths(days.slice(1)),[]);
  assert.equal(change([{month:"2026-01",value:20},{month:"2026-03",value:10}]),null);
  const result = keywordMetrics([{text:"Example", closeVariants:["examples"],keywordMetrics:{
    avgMonthlySearches:"1200",averageCpcMicros:"1250000",competitionIndex:90,
    monthlySearchVolumes:[{month:"JANUARY",year:"2026",monthlySearches:"60"},{month:"DECEMBER",year:"2025",monthlySearches:"50"}]
  }}],"INR").get("examples");
  assert.equal(result.volume,1200);
  assert.equal(result.cpc,1.25);
  assert.equal(result.difficulty,undefined);
  assert.equal(change(result.months),20);
});

test("keyword CSV enrichment, filters and exports", async () => {
  const { importMetrics,visibleKeywords,csvReport } = await import("../src/services/keywordTools.js");
  const { keywordPdf } = await import("../src/services/keywordPdf.js");
  const rows=[{keyword:"Best courses",intent:"commercial",sources:["Google"],longTail:false},{keyword:"=2+2",intent:"informational",sources:["Bing"],question:true}];
  const enriched=importMetrics("Keyword,Volume,CPC,Currency,Difficulty,SERP Features\nbest courses,100,0,INR,52,Video|Map",rows);
  assert.equal(enriched[0].cpc,0);
  assert.equal(enriched[0].difficulty,52);
  assert.equal(enriched[0].serp.length,2);
  assert.throws(()=>importMetrics("Keyword,Difficulty\nbest courses,120",rows));
  assert.equal(visibleKeywords(enriched,"commercial","all").length,1);
  assert.equal(visibleKeywords(enriched,"all","question").length,1);
  const report={query:"Example",ideas:[],createdAt:new Date().toISOString()};
  assert.ok(csvReport(report,enriched).includes("'=2+2"));
  assert.ok(keywordPdf(report,enriched).output().startsWith("%PDF"));
});

test("insights use selected account records, validate plans and persist task transitions", async t => {
  const Record = require("./models/MarketingRecord");
  const insights = require("./services/insights");
  const owner = "a".repeat(24), stranger = "b".repeat(24);
  const source = { _id:"c".repeat(24), owner, kind:"seo", createdAt:new Date(),
    data:{ analyzedUrl:"https://example.org/?secret=private", seoScore:91, issues:[{title:"Slow loading"}], checks:[] } };
  const rows = [source];
  const select = q => rows.filter(row=>row.owner===q.owner &&
    (!q._id || (q._id.$in ? q._id.$in.includes(row._id) : q._id===row._id)) &&
    (q.kind.$in ? q.kind.$in.includes(row.kind) : q.kind===row.kind));
  t.mock.method(Record,"find",q=>({
    sort(){return this;},limit(){return this;},select(){return this;},lean(){return select(q);},
  }));
  t.mock.method(Record,"findOne",q=>({lean:()=>select(q)[0]}));
  t.mock.method(Record,"create", async fields=>{
    await new Record(fields).validate();
    const saved = { ...fields, _id:"d".repeat(24), createdAt:new Date() };
    rows.push(saved);
    return saved;
  });
  t.mock.method(Record,"findOneAndUpdate",(q,u)=>({lean(){
    const saved=select(q)[0];
    if (saved) saved.data.tasks[0].status=u.$set["data.tasks.0.status"];
    return saved;
  }}));
  const task = {source:"seo",title:"Check LCP",action:"Measure the main image",verify:"Run Lighthouse",impact:"High",effort:"Low"};
  const plan = {tasks:[{...task,impact:"Low"},task], content:"Write a guide",
    weeks:Array(4).fill("Review"), days:Array(30).fill("Run an audit")};
  assert.throws(()=>insights.parsePlan(JSON.stringify({...plan,days:[]}),[insights.summarize(source)]));
  assert.equal(insights.summarize({kind:"analytics",data:{}}),null);
  t.mock.method(insights,"planFor",async sources=>insights.parsePlan(JSON.stringify(plan),sources));
  t.mock.method(insights,"answer",async ({plan})=>plan.sources[0].label);
  t.mock.method(require("./models/User"),"exists",async ()=>true);
  const server=require("./server").listen(0,"127.0.0.1");
  t.after(()=>server.close());
  await once(server,"listening");
  const request = (id,path="",data,method=data?"POST":"GET")=>fetch("http://127.0.0.1:"+server.address().port+"/api/insights"+path,{
    method,headers:{Authorization:id?"Bearer "+jwt.sign({id},process.env.JWT_SECRET):"","Content-Type":"application/json"},body:JSON.stringify(data)
  });
  assert.equal((await request(null)).status,401);
  assert.equal((await (await request(stranger)).json()).sources.length,0);
  const sources = (await (await request(owner)).json()).sources;
  assert.equal(sources.length,1);
  assert.equal(sources[0].label,"example.org/");
  const body={ids:[source._id]};
  assert.equal((await request(stranger,"",body)).status,400);
  const report=await (await request(owner,"",body)).json();
  assert.equal(report.tasks[0].impact,"High");
  assert.equal(report.days.length,30);
  assert.equal(report.weeks.length,4);
  const path="/"+report.id+"/tasks/0";
  assert.equal((await request(stranger,path,{status:"planned"},"PATCH")).status,404);
  for (const status of ["planned","done","planned"]) {
    assert.equal((await (await request(owner,path,{status},"PATCH")).json()).tasks[0].status,status);
  }
  assert.equal((await (await request(owner)).json()).plans[0].tasks[0].status,"planned");
  const ask={id:report.id,question:"Which page?"};
  assert.equal((await request(stranger,"/chat",ask)).status,404);
  assert.equal((await (await request(owner,"/chat",ask)).json()).text,"example.org/");
});

test("GA4 owner isolation, consent, replay, property validation and disconnect", async t=>{
  const app = require("./server");
  const mongoose = require("mongoose");
  const Flow = mongoose.model("AnalyticsFlow"), Link = mongoose.model("AnalyticsLink");
  const config = {GA4_CLIENT_ID:"test",GA4_CLIENT_SECRET:"test",GA4_TOKEN_KEY:Buffer.alloc(32,1).toString("base64")};
  for (const [key,value] of Object.entries(config)) {
    const old = process.env[key];
    t.after(()=>{if(old===undefined) delete process.env[key]; else process.env[key]=old;});
    process.env[key]=value;
  }
  let flow, link;
  t.mock.method(require("./models/User"),"exists",async()=>true);
  t.mock.method(Flow,"create",async row=>{flow=row;});
  t.mock.method(Flow,"findOneAndDelete",async q=>{
    if(flow?._id!==q._id) return null;
    const row=flow; flow=null; return row;
  });
  t.mock.method(Flow,"deleteMany",async()=>{});
  t.mock.method(Link,"findById",async id=>link?._id===id?link:null);
  t.mock.method(Link,"deleteOne",async q=>{if(link._id===q._id) link=null;});
  t.mock.method(Link,"updateOne",async(q,u)=>{
    link={...link,_id:q._id,...u.$set};
    return {matchedCount:1};
  });
  const request=global.fetch;
  t.mock.method(global,"fetch",async(url,opts)=>{
    if(String(url).includes("accountSummaries")) return Response.json({accountSummaries:[{propertySummaries:[{property:"properties/123",displayName:"Store"}]}]});
    if(opts.body.has("refresh_token")) assert.equal(opts.body.get("refresh_token"),"test-refresh");
    return Response.json({access_token:"test-access",refresh_token:"test-refresh",scope:"https://www.googleapis.com/auth/analytics.readonly"});
  });
  const server=app.listen(0,"127.0.0.1");
  t.after(()=>server.close());
  await once(server,"listening");
  const base="http://127.0.0.1:"+server.address().port+"/api/ga4";
  const send=(path,method="GET",id="a".repeat(24),property)=>request(base+path,{method,
    headers:{Authorization:"Bearer "+jwt.sign({id},process.env.JWT_SECRET),"Content-Type":"application/json"},
    body:property?JSON.stringify({id:property}):undefined});
  assert.equal((await request(base)).status,401);
  const start=await send("/connect","POST");
  const cookie=start.headers.get("set-cookie").split(";")[0];
  const url=new URL((await start.json()).url);
  assert.equal(url.searchParams.get("code_challenge_method"),"S256");
  const callback=async c=>(await request(base+"/callback?code=example&state="+url.searchParams.get("state"),{redirect:"manual",headers:{cookie:c}})).headers.get("location");
  assert.equal(await callback("ga4flow=wrong"),"/?ga4=failed");
  assert.equal(await callback(cookie),"/?ga4=linked");
  assert.notEqual(link.token,"test-refresh");
  assert.equal(await callback(cookie),"/?ga4=failed");
  assert.equal((await send("/properties","GET","b".repeat(24))).status,404);
  assert.equal((await (await send("/properties")).json())[0].name,"Store");
  assert.equal((await send("/property","PUT",undefined,"properties/999")).status,403);
  assert.equal((await send("/property","PUT",undefined,"properties/123")).status,204);
  assert.deepEqual(await (await send("")).json(),{configured:true,linked:true,property:"properties/123"});
  const query="/report?start=2026-01-01&end=2026-01-07&property=properties/";
  assert.equal((await send(query+"999")).status,409);
  assert.equal((await send(query+"123","GET","b".repeat(24))).status,409);
  t.mock.method(require("./services/ga4Reports"),"fetchReports",async property=>{
    assert.equal(property,"properties/123");
    return {summary:null};
  });
  assert.deepEqual(await (await send(query+"123")).json(),{summary:null});
  assert.equal((await send("","DELETE")).status,204);
  assert.equal(link,null);
});

test("GA4 validates custom dates and preserves unavailable metrics",()=>{
  const {dateRange,normalize}=require("./services/ga4Reports");
  assert.equal(dateRange("2026-02-29","2026-03-01"),null);
  assert.equal(dateRange("2026-02-01","2026-01-01"),null);
  assert.equal(dateRange("2024-01-01","2025-01-01"),null);
  const r=normalize(Array.from({length:7},()=>({})),dateRange("2024-02-29","2024-02-29"));
  assert.equal(r.summary,null);
  assert.deepEqual(r.daily,[]);
});

test("GA4 batch report mapping, aggregate-only AI and safe exports",async t=>{
  const {dateRange,fetchReports,recommend}=require("./services/ga4Reports");
  const {reportRows,csv,pdf}=await import("../src/services/ga4Export.js");
  const range=dateRange("2026-01-01","2026-01-31");
  const sizes=[];
  t.mock.method(global,"fetch",async(url,options)=>{
    assert.match(url,/properties\/123:batchRunReports$/);
    const {requests}=JSON.parse(options.body);
    sizes.push(requests.length);
    return Response.json({reports:requests.map(q=>{
      assert.deepEqual(q.dateRanges,[range]);
      const dim=q.dimensions?.[0].name;
      return {metadata:{currencyCode:"INR"},rows:[{
        dimensionValues:[{value:dim==="date"?"20260103":"=unsafe"}],
        metricValues:q.metrics.map(m=>({value:m.name==="bounceRate"?"0.325":"7"}))
      }]};
    })});
  });
  const r=await fetchReports("properties/123","test",range);
  assert.deepEqual(sizes,[5,2]);
  assert.equal(r.summary.totalUsers,7);
  assert.equal(r.daily[0].sessions,7);
  assert.equal(r.pages[0].screenPageViews,7);
  assert.equal(r.cities[0].sessions,7);
  t.mock.method(require("./services/aiService"),"generateAIContent",async prompt=>{
    assert.deepEqual(JSON.parse(prompt),r.summary);
    return "Review conversions";
  });
  const rows=reportRows(r,"Test",await recommend(r.summary));
  assert.ok(csv(rows).includes("32.5%"));
  assert.ok(csv(rows).includes("'=unsafe"));
  assert.ok((await pdf(rows)).output().startsWith("%PDF"));
});
