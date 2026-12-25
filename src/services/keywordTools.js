import Papa from "papaparse";

const key = value => value.trim().toLowerCase().replace(/\s+/g," ");
export function importMetrics(text, keywords) {
  const csv = Papa.parse(text.replace(/^\uFEFF/,""), {
    header:true, skipEmptyLines:"greedy", transformHeader:key, delimitersToGuess:[",","\t",";"],
  });
  if (csv.errors.length || !csv.meta.fields?.includes("keyword"))
    throw new Error("Use a CSV with a Keyword column and one row per phrase.");
  const rows = new Map(csv.data.map(r=>[key(r.keyword),r]));
  let matched = 0;
  const updated = keywords.map(item=>{
    const row = rows.get(key(item.keyword));
    if (!row) return item;
    const fields = {};
    const read = (name, value, max=Number.MAX_SAFE_INTEGER) => {
      if (!value?.trim()) return;
      const n = Number(value.trim().replace(/,(?=\d{3}(?:,|$))/g,""));
      if (!Number.isFinite(n) || n<0 || n>max || (name==="volume" && !Number.isInteger(n)))
        throw new Error("Invalid "+name+" for "+item.keyword);
      fields[name] = n;
    };
    read("volume",row.volume ?? row["avg. monthly searches"]);
    read("cpc",row.cpc ?? row["avg. cpc"]);
    read("difficulty",row.difficulty ?? row["keyword difficulty"],100);
    if (fields.cpc != null) {
      if (!/^[a-z]{3}$/i.test(row.currency || "")) throw new Error("Include a currency code such as INR or USD for each CPC.");
      fields.currency = row.currency.toUpperCase();
    }
    if (row["serp features"]) fields.serp = row["serp features"].split("|").map(s=>s.trim()).filter(Boolean);
    if (!Object.keys(fields).length) return item;
    matched++;
    return { ...item, ...fields, imported:Object.keys(fields).filter(k=>k!=="currency") };
  });
  if (!matched) throw new Error("No matching keywords with usable metrics found.");
  return updated;
}

export function visibleKeywords(rows, intent, type) {
  const result = rows.filter(r=>(intent==="all" || intent===r.intent) &&
    (type==="all" || (type==="trend" ? r.trend != null : r[type])));
  return type==="trend" ? result.sort((a,b)=>b.trend-a.trend) : result;
}

export function trendLabel(row) {
  if (row.trend == null) return "N/A";
  return (row.trend>0 ? "+" : "")+row.trend+"% "+row.trendSource;
}

export function csvReport(report, rows) {
  return Papa.unparse(rows.map(r=>({
    Keyword:r.keyword, Volume:r.volume ?? "", CPC:r.cpc ?? "", Currency:r.currency || "",
    Difficulty:r.difficulty ?? "", Intent:r.intent, "SERP Features":r.serp?.join("|") || "",
    Trend:trendLabel(r), Period:r.period?.map(p=>p.month+" "+p.value).join(" to ") || "",
    Sources:r.sources.join(", "), "Metrics provider":r.source || "", "Imported fields":r.imported?.join(", ") || "",
    "Long tail":r.longTail, Question:r.question, "Analyzed UTC":report.createdAt,
  })),{escapeFormulae:true});
}

export function downloadCsv(report, rows) {
  const url = URL.createObjectURL(new Blob(["\uFEFF",csvReport(report,rows)],{type:"text/csv;charset=utf-8"}));
  const link = document.createElement("a");
  link.href=url;
  link.download="Ignite-Keywords.csv";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
