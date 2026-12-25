import { useState, useRef, useEffect } from "react";
import { Search, Download } from "lucide-react";
import { runComparison, targets, insights } from "../services/comparison";
import api from "../services/api";
import "./competitors.css";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";

const labels = ["Your website","Competitor 1","Competitor 2 (optional)","Competitor 3 (optional)"];
const key = import.meta.env.VITE_PAGESPEED_API_KEY;

export default function CompetitorModule() {
  const [inputs,setInputs] = useState(["","","",""]);
  const [report,setReport] = useState(null);
  const [progress,setProgress] = useState("");
  const [error,setError] = useState("");
  const active = useRef(null);
  useEffect(() => () => active.current?.abort(), []);

  async function analyze(event) {
    event.preventDefault();
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setReport(null);
    setError("");
    try {
      const urls = targets(inputs);
      const result = await runComparison(urls, api, key === "YOUR_API_KEY_HERE" ? "" : key, controller.signal, setProgress);
      if (controller.signal.aborted) return;
      setReport(result);
      api.post("/records/competitors", result).catch(() => {
        setReport(current => current === result ? { ...result, saveFailed: true } : current);
      });
    } catch (err) {
      if (!controller.signal.aborted) setError(err.message.replace(/^BAD_URL: /,""));
    } finally {
      active.current = null;
      setProgress("");
    }
  }

  async function download() {
    try {
      const { comparisonPdf } = await import("../services/comparePdf");
      comparisonPdf(report).save("Ignite-Comparison-" + report.sites[0].name + ".pdf");
    } catch {
      setError("PDF export failed. Please retry.");
    }
  }

  const sites = report?.sites || [];
  const scores = sites.filter(s => s.seoScore != null);
  return (
    <div className="competition">
      <h2 style={{ margin: "0 0 20px", fontSize: 20, fontWeight: 700, color: "var(--text)", fontFamily: "'Sora', sans-serif" }}>Competitor Analysis</h2>
      <form onSubmit={analyze}>
        <div className="compare-grid">
          {labels.map((label,i) => <label key={label}>{label}
            <input inputMode="url" required={i<2} disabled={!!progress} value={inputs[i]} placeholder={i ? "competitor.com" : "example.com"}
              onChange={e => { setInputs(inputs.map((v,j)=> i===j ? e.target.value : v)); setReport(null); setError(""); }} />
          </label>)}
        </div>
        <div className="compare-actions">
          <button disabled={!!progress}><Search size={15} />Compare</button>
          {progress && <><span role="status">{progress}</span><button type="button" onClick={()=>active.current?.abort()}>Cancel</button></>}
          {report && <button type="button" onClick={download}><Download size={15} />Download PDF</button>}
        </div>
      </form>
      {error && <p role="alert">{error}</p>}
      {!report && !progress && !error && <section>Compare one public page with up to three alternatives using PageSpeed Insights and source HTML.</section>}
      {report && <>
        {report.saveFailed && <p role="alert">Comparison available, but saving for AI Insights failed.</p>}
        {report.failures.map(f => <p key={f} role="alert">{f}</p>)}
        <div className="compare-grid">
          {sites.map((c,i) => {
            const delta = i && c.seoScore != null && sites[0].seoScore != null ? c.seoScore - sites[0].seoScore : null;
            return <section key={c.url}>
              <div className="compare-row"><strong>{c.name}</strong><b style={{fontSize:20,color:"#818cf8"}}>{c.seoScore ?? "N/A"}</b></div>
              <p style={{fontSize:11,marginBottom:12,color:delta ? delta>0 ? "#10b981":"#f87171":"var(--text-dim)"}}>
                {c.label} · SEO {delta != null && <>{delta>0?"+":""}{delta} pts vs you</>}
              </p>
              {["Mobile performance","Word count (approx.)","Internal links"].map(k=><div className="compare-row" key={k}><span>{k}</span>{c.metrics[k] ?? "N/A"}</div>)}
              {c.errors.map(e=><p key={e} role="alert">{e}</p>)}
            </section>;
          })}
        </div>
        {scores.length >= 2 && (
      <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 20 }}>
        <p style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 600, color: "var(--text)" }}>SEO Score Comparison</p>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={scores} margin={{ top: 5, right: 5, left: -20, bottom: 0 }} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" stroke="#ffffff0a" horizontal={false} />
            <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: "#888" }} />
            <YAxis dataKey="label" type="category" tick={{ fontSize: 11, fill: "#888" }} width={100} />
            <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
            <Bar dataKey="seoScore" fill="#6366f1" radius={[0, 4, 4, 0]} name="SEO Score" />
          </BarChart>
        </ResponsiveContainer>
      </div>
        )}
        <section style={{overflowX:"auto"}}>
          <h3>Technical SEO &amp; content</h3>
          <p>Single-page measurements · {new Date(report.createdAt).toLocaleString()}</p>
          <table>
            <thead><tr><th>Metric</th>{sites.map(s=><th key={s.url}>{s.label}<br/><span>{s.final}</span></th>)}</tr></thead>
            <tbody>{Object.keys(sites[0].metrics).map(k=><tr key={k}>
              <th>{k}</th>
              {sites.map(s=><td key={s.url}>{s.metrics[k] ?? "N/A"}</td>)}
            </tr>)}</tbody>
          </table>
        </section>
        <section>
          <h3>Strengths, weaknesses &amp; content gaps</h3>
          <p>Compared with your page. Unique terms in the first 40 source headings suggest topics to review. They may already appear in your body text.</p>
          {sites.slice(1).map(site=><div key={site.url} className="compare-rival">
            <strong>{site.label} · {site.name}</strong>
            {insights(site).map(([label,value])=><p key={label}><b>{label}</b> · {value}</p>)}
          </div>)}
        </section>
        <section><h3>AI Competitive Strategy</h3>
          <p style={{whiteSpace:"pre-line"}}>{report.strategy || "AI strategy unavailable for this run. The measured comparisons remain available."}</p>
        </section>
      </>}
    </div>
  );
}
