const definitions = [
  ["summary",null,["totalUsers","sessions","screenPageViews","bounceRate","keyEvents","ecommercePurchases","purchaseRevenue"]],
  ["daily","date",["totalUsers","sessions","screenPageViews"]],
  ["channels","sessionDefaultChannelGroup",["sessions"]],
  ["pages","pagePath",["screenPageViews"]],
  ["devices","deviceCategory",["sessions"]],
  ["countries","country",["sessions"]],
  ["cities","city",["sessions"]]
];

function dateRange(start,end) {
  const valid = d => typeof d === "string" && /^20\d\d-\d\d-\d\d$/.test(d)
    && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;
  if (!valid(start) || !valid(end) || start>end || Date.parse(end)-Date.parse(start)>365*86400000) return null;
  return {startDate:start,endDate:end};
}

function request([name,dim,metrics],range) {
  const report = {dateRanges:[range],metrics:metrics.map(name=>({name}))};
  if (dim) {
    report.dimensions=[{name:dim}];
    report.limit=name==="daily"?"366":"10";
    report.orderBys=name==="daily" ? [{dimension:{dimensionName:dim}}]
      : [{metric:{metricName:metrics[0]},desc:true}];
  }
  return report;
}

function normalize(reports,range) {
  if (reports.length!==definitions.length) throw Error("Incomplete reports");
  const meta = reports[0].metadata || {};
  const result = {range,currency:meta.currencyCode,zone:meta.timeZone,
    limited:reports.some(r=>r.metadata?.subjectToThresholding || r.metadata?.dataLossFromOtherRow || r.metadata?.samplingMetadatas?.length)};
  definitions.forEach(([name,dim,metrics],index)=>{
    const rows = (reports[index].rows || []).map(row=>{
      const values = {};
      if (dim) values.label = row.dimensionValues[0].value;
      metrics.forEach((metric,i)=>{
        const raw = row.metricValues[i]?.value;
        values[metric] = raw && Number.isFinite(Number(raw)) ? Number(raw) : null;
      });
      return values;
    });
    result[name] = dim ? rows : rows[0] || null;
  });
  return result;
}

async function fetchReports(property,access,range) {
  if (!/^properties\/\d+$/.test(property) || !range || !access) throw Error("Invalid report request");
  const reports=[];
  // Google limits each batch to five reports for the same property.
  for (let i=0;i<definitions.length;i+=5) {
    const requests=definitions.slice(i,i+5).map(d=>request(d,range));
    const response=await fetch("https://analyticsdata.googleapis.com/v1beta/"+property+":batchRunReports",{
      method:"POST",headers:{Authorization:"Bearer "+access,"Content-Type":"application/json"},
      body:JSON.stringify({requests}),signal:AbortSignal.timeout(20000)
    });
    if(!response.ok) throw Object.assign(Error("Analytics request failed"),{status:response.status});
    reports.push(...(await response.json()).reports);
  }
  return normalize(reports,range);
}

async function recommend(summary,currency) {
  const ai=require("./aiService");
  return ai.generateAIContent(JSON.stringify({...summary,currency}),{
    system:"Give two concise marketing experiments based only on these GA4 totals. Cite the observed metrics. bounceRate is a fraction. Use only the supplied ISO currency. Never infer individual users or non-purchasing segments from key events. Do not infer trends, causes or unconfigured tracking. Plain text under 90 words."
  });
}
module.exports={dateRange,fetchReports,normalize,recommend};
