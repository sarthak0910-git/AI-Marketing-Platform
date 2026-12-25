import { reportWriter } from "./seoPdf.js";
import { trendLabel } from "./keywordTools.js";

export function keywordPdf(report, rows) {
  const { doc, block, section, room, purple } = reportWriter(report,"Keyword research","Keyword discovery","Intent is estimated. Wikipedia views measure article readership.");
  block(report.query,16,true);
  block(rows.length+" selected phrases   /   "+report.createdAt);
  block("Sources are listed per phrase. Missing values are unavailable. Long-tail means four or more words. AI ideas use the full query.");
  section("AI content ideas");
  if (!report.ideas.length) block("Ideas unavailable.");
  for (const idea of report.ideas) block(idea);
  section("Keywords and intent");
  for (const r of rows) {
    room(90);
    block(r.keyword,12,true,purple);
    block([r.intent, r.longTail && "long-tail", r.question && "question", ...r.sources].filter(Boolean).join("   /   "),10);
    if (r.volume!=null || r.cpc!=null || r.difficulty!=null || r.serp)
      block("Monthly searches "+(r.volume??"N/A")+"     CPC "+(r.cpc==null?"N/A":r.currency+" "+r.cpc)+"     Difficulty "+(r.difficulty??"N/A")+"     SERP "+(r.serp?.join(", ")||"N/A"),10);
    if (r.source || r.imported) block([r.source,r.imported && "Imported: "+r.imported.join(", ")].filter(Boolean).join(" / "),10);
    if (r.period) block(trendLabel(r)+"    "+r.period.map(p=>p.month+" ("+p.value+")").join(" to "),10);
  }
  return doc;
}
