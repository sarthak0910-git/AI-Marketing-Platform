import { jsPDF } from "jspdf";
import { statusText } from "./seoReport.js";

export function reportWriter(r, title = "SEO report", scope = "Single page audit", sources = "PageSpeed Insights + public HTML") {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const purple = "#5144be", ink = "#202439";
  let y;
  function header() {
    doc.setFillColor("#18192e").rect(0,0,596,68,"F");
    doc.setFont("helvetica","bold").setTextColor("#ffffff").setFontSize(17);
    doc.text("Ignite AI   /   " + title,40,41);
    doc.setFontSize(10).text(r.createdAt.slice(0,10),555,40,{align:"right"});
    doc.setTextColor("#686884").setFontSize(9);
    doc.text(scope + "    /    " + sources,40,812);
    doc.text(String(doc.getNumberOfPages()),555,812,{align:"right"});
    y = 95;
  }
  function room(height) {
    if (y + height > 790) { doc.addPage(); header(); }
  }
  function block(value, size = 11, bold = false, color = ink) {
    const text = String(value).replace(/[\u2010-\u2015]/g,"-").replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[\u202f\u00a0]/g," ");
    const font = bold ? "bold" : "normal";
    doc.setFont("helvetica",font).setFontSize(size);
    for (const line of doc.splitTextToSize(text,505)) {
      room(size+5);
      doc.setFont("helvetica",font).setFontSize(size).setTextColor(color);
      if (/[^\x20-\x7e]/.test(line) && typeof document !== "undefined") {
        // Browser fonts preserve multilingual titles and recommendations.
        const canvas = document.createElement("canvas");
        canvas.width = 1530;
        canvas.height = (size+6)*3;
        const ctx = canvas.getContext("2d");
        ctx.scale(3,3);
        ctx.fillStyle = color;
        ctx.font = (bold ? "bold " : "") + size + "px sans-serif";
        const width = Math.min(510, Math.ceil(ctx.measureText(line).width)+2);
        ctx.fillText(line,0,size+1,width);
        doc.addImage(canvas.toDataURL("image/png"),"PNG",40,y-size-1,510,size+6);
      } else doc.text(line,40,y);
      y += size+5;
    }
    y += 4;
  }
  function section(label) {
    room(70);
    y += 10;
    block(label,14,true,purple);
  }
  header();
  return { doc, block, room, section, purple, cursor: () => y, advance: n => { y += n; } };
}

export function seoPdf(r) {
  const { doc, block, room, section, purple } = reportWriter(r);
  block(r.analyzedUrl,13,true);
  if (r.requestedUrl !== r.analyzedUrl) block("Requested URL: " + r.requestedUrl);
  block("Analyzed " + r.createdAt);
  section("Lighthouse scores / 100");
  block([["SEO",r.seoScore],["Mobile speed",r.perfScore],["Desktop speed",r.desktopPerf],
    ["Accessibility",r.a11yScore],["Best practices",r.bpScore]].map(([k,v]) => k+" "+(v ?? "N/A")).join("    "));
  block(["lcp","tbt","cls","fcp","ttfb","si"].map(k => k.toUpperCase()+" "+r[k]).join("   |   "));
  block(r.critical+" critical    /    "+r.warnings+" warnings    /    "+r.info+" informational");
  section("Technical checks");
  for (const c of r.checks) block(c.label+"   /   "+statusText(c.pass));
  section("On-page SEO / source HTML before JavaScript");
  if (!r.rows.length) block("Public HTML unavailable. Only PageSpeed checks are included.");
  for (const [key,value] of r.rows) block(key+"    "+value);
  section("Detected issues and solutions");
  if (!r.issues.length) block("No issues found in the completed checks.");
  for (const issue of r.issues) {
    room(98);
    block(issue.type.toUpperCase()+"   /   "+issue.title,12,true);
    block(issue.detail);
    block("Impact: "+issue.impact);
    block("Action: "+issue.solution,11,false,purple);
  }
  section("AI recommendations / Groq");
  block(r.advice || "AI recommendations unavailable for this run.");
  return doc;
}
