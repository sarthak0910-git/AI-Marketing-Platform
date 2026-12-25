import { reportWriter } from "./seoPdf.js";
import { insights } from "./comparison.js";

export function comparisonPdf(report) {
  const writer = reportWriter(report, "Competitor analysis", "Page comparison");
  const { doc, block, section, room, purple } = writer;
  const { sites } = report;
  block("Analyzed " + report.createdAt);
  for (const site of sites) {
    room(70);
    block(site.label + "  /  " + site.final, 11, true);
    if (site.url !== site.final) block("Requested " + site.url);
    for (const message of site.errors) block(message);
  }
  for (const failure of report.failures) block(failure);
  section("Side-by-side results");
  const width = 335 / sites.length;
  const row = (label, values, header) => {
    doc.setFont("helvetica",header ? "bold" : "normal").setFontSize(9);
    const lines = [doc.splitTextToSize(label,157),...values.map(v=>doc.splitTextToSize(String(v ?? "N/A").replace(/[^\x20-\x7e]/g,"-"),width-4))];
    const height = Math.max(...lines.map(l=>l.length))*11+10;
    room(height);
    const start = cursor();
    doc.setFont("helvetica",header ? "bold" : "normal").setFontSize(9).setTextColor(header ? purple : "#202439");
    lines.forEach((l,i)=>doc.text(l,i ? 210+(i-1)*width : 40,start));
    advance(height);
  };
  const { cursor, advance } = writer;
  row("Metric",sites.map(s=>s.label),true);
  for (const key of Object.keys(sites[0].metrics).slice(0,-2)) row(key,sites.map(s=>s.metrics[key]));
  section("Competitive strengths and content gaps");
  block("Compared with your page. Terms from source headings are ideas to investigate, not proof of missing coverage.");
  for (const site of sites.slice(1)) {
    room(85);
    block(site.label+" / "+site.name,12,true,purple);
    for (const [label,text] of insights(site)) block(label+" - "+text);
  }
  section("AI strategy");
  block(report.strategy || "AI strategy unavailable for this run.");
  section("Source metadata");
  for (const site of sites) {
    room(75);
    block(site.label+" / "+site.name,11,true,purple);
    for (const key of ["Page title","Meta description"]) block(key+" - "+(site.metrics[key] ?? "Unavailable"));
  }
  return doc;
}
