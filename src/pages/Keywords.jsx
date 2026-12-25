import { useEffect, useRef, useState } from "react";
import { Search, TrendingUp, TrendingDown } from "lucide-react";
import api from "../services/api";
import { downloadCsv, importMetrics, trendLabel, visibleKeywords } from "../services/keywordTools";
import "./keywords.css";
import Badge from "../components/Badge";
import IntentBadge from "../components/IntentBadge";

export default function KeywordModule() {
  const [filter, setFilter] = useState("all");
  const [type,setType] = useState("all");
  const [query,setQuery] = useState("");
  const [report,setReport] = useState(null);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  const active = useRef(null);
  useEffect(()=>()=>active.current?.abort(),[]);
  const intents = ["all", "informational", "commercial", "transactional", "navigational"];
  const rows = report?.keywords || [];
  const filtered = visibleKeywords(rows,filter,type);
  const groups = [["all","All phrases"],["longTail","Long-tail"],["question","Questions"],["trend","Trends"]];

  async function search(event) {
    event.preventDefault();
    if (!query.trim() || active.current) return;
    const controller = new AbortController();
    active.current=controller;
    setError("");
    setBusy(true);
    setReport(null);
    setType("all");
    try {
      const {data} = await api.post("/keywords",{query:query.trim()},{signal:controller.signal,timeout:48000});
      if (!data?.keywords?.length) throw new Error();
      setReport(data);
    } catch(err) {
      if (!controller.signal.aborted) setError(err.response?.data?.message || "Research unavailable. Check the backend connection and retry.");
    } finally {
      active.current=null;
      setBusy(false);
    }
  }

  async function upload(event) {
    const file=event.target.files[0];
    event.target.value="";
    if (!file) return;
    try {
      if (file.size>2000000) throw new Error("Choose a CSV smaller than 2 MB.");
      const bytes=await file.arrayBuffer();
      const text=new TextDecoder(new Uint8Array(bytes)[0]===255?"utf-16le":"utf-8").decode(bytes);
      const keywords=importMetrics(text,report.keywords);
      setReport(current=>current===report ? {...report,keywords} : current);
      setError("");
    } catch(err) { setError(err.message); }
  }

  async function pdf() {
    try {
      const { keywordPdf }=await import("../services/keywordPdf");
      keywordPdf(report,filtered).save("Ignite-Keywords.pdf");
    } catch { setError("Unable to generate PDF. Please retry."); }
  }

  return (
    <div className="kw-page">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "var(--text)", fontFamily: "'Sora', sans-serif" }}>Keyword Research</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {intents.map(i => (
            <button key={i} onClick={() => setFilter(i)} style={{ padding: "5px 12px", borderRadius: 20, border: "1px solid", borderColor: filter === i ? "#6366f1" : "var(--border)", background: filter === i ? "#6366f133" : "transparent", color: filter === i ? "#a5b4fc" : "var(--muted)", fontSize: 11, cursor: "pointer", fontWeight: filter === i ? 600 : 400 }}>{i}</button>
          ))}
        </div>
      </div>
      <form onSubmit={search}>
        <input aria-label="Keyword" placeholder="Enter a topic or keyword" value={query} disabled={busy} maxLength={100}
          onChange={e=>{setQuery(e.target.value);setError("");}} />
        <button className="kw-primary" disabled={busy || !query.trim()}><Search size={15}/>{busy?"Researching…":"Research"}</button>
        {busy && <button type="button" onClick={()=>active.current?.abort()}>Cancel</button>}
      </form>
      {error && <p role="alert" style={{color:"#fca5a5"}}>{error}</p>}
      {report && <>
        <div className="kw-actions">
          {groups.map(([id,label])=><button key={id} aria-pressed={type===id} onClick={()=>setType(id)}>{label} ({visibleKeywords(rows,filter,id).length})</button>)}
          <button disabled={!filtered.length} onClick={()=>downloadCsv(report,filtered)}>CSV</button>
          <button disabled={!filtered.length} onClick={pdf}>Download PDF</button>
        </div>
        <p>Results for <strong>{report.query}</strong> · {new Date(report.createdAt).toLocaleString()} · Intent estimated from wording. Long-tail means 4+ words.</p>
        <p>Questions come from autocomplete. Wikipedia trends compare complete months of article views, not Google search volume.</p>
        {report.saved === false && <p role="alert">Results available, but saving for AI Insights failed.</p>}
        {!!report.failed.length && <p role="status">Some requests failed for {report.failed.join(", ")}. Available results are shown.</p>}
      </>}
      <div className="kw-table">
        <table>
          <thead><tr>
            {["Keyword", "Volume", "CPC", "Difficulty", "Intent", "SERP Features", "Trend"].map(h => <th key={h}>{h}</th>)}
          </tr></thead>
          <tbody>
            {!filtered.length && <tr><td colSpan={7} role="status">{busy?"Collecting suggestions, trends and content ideas…":report?"No matches for these filters.":"Enter a keyword to discover related searches and questions."}</td></tr>}
            {filtered.map(kw=><tr key={kw.keyword}>
              <td><strong>{kw.keyword}</strong><small>{kw.sources.join(" · ")}</small>
                {kw.source && <small>{kw.source}</small>}
                {kw.imported && <small>Imported · {kw.imported.join(", ")}</small>}
              </td>
              <td>{kw.volume?.toLocaleString() ?? "N/A"}</td>
              <td>{kw.cpc==null?"N/A":<span style={{color:"#10b981"}}>{kw.currency} {kw.cpc.toLocaleString(undefined,{maximumFractionDigits:6})}</span>}</td>
              <td>{kw.difficulty==null?"N/A":<><meter min="0" max="100" value={kw.difficulty}/> {kw.difficulty}</>}</td>
              <td><IntentBadge intent={kw.intent}/></td>
              <td>{kw.serp?.length?kw.serp.map(s=><Badge key={s} color="purple">{s}</Badge>):"N/A"}</td>
              <td>{kw.trend==null?"N/A":<>
                <span style={{color:kw.trend>0?"#10b981":kw.trend<0?"#f87171":"var(--text-dim)"}}>
                  {kw.trend>0?<TrendingUp size={13}/>:kw.trend<0?<TrendingDown size={13}/>:null} {trendLabel(kw)}
                </span>
                {kw.period.map(p=><small key={p.month}>{p.month} · {p.value.toLocaleString()}</small>)}
              </>}</td>
            </tr>)}
          </tbody>
        </table>
      </div>
      {report && <>
        <details>
          <summary>About unavailable metrics · Import CSV</summary>
          <p>Google Ads historical metrics require configured access and may group close variants. Ad competition is separate from SEO difficulty. Missing metrics stay N/A.</p>
          <p>Enrich matching phrases locally with CSV columns Keyword, Volume, CPC, Currency, Difficulty and SERP Features. Use a currency code like INR, 0–100 for difficulty and | between SERP features. Imports apply to this search only.</p>
          <input type="file" accept=".csv,.tsv,.txt" aria-label="Import keyword metrics" onChange={upload}/>
        </details>
        <section><h3>AI Content Ideas</h3>
          {report.ideas.length?<ol>{report.ideas.map(idea=><li key={idea}>{idea}</li>)}</ol>:<p>AI ideas unavailable for this search.</p>}
        </section>
      </>}
    </div>
  );
}
