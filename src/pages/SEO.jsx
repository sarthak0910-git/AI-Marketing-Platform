import { SeoDetails, PdfButton } from "../components/SeoDetails";
import { buildReport, adviceInput, statusText } from "../services/seoReport";
import { fetchPSI, normalizeTarget } from "../services/pageSpeed";
import api from "../services/api";
import { parsePSI } from "../services/parsePSI";
import { useState, useEffect, useRef } from "react";
import { CheckCircle2, AlertCircle, Info, Search, Loader, Globe, Zap, ExternalLink, Key } from "lucide-react";
import ScoreGauge from "../components/ScoreGauge";
import Badge from "../components/Badge";

// ─── PageSpeed Insights API ──────────────────────────────────────────────────
// Set VITE_PAGESPEED_API_KEY in your .env.local file.
// Vite only exposes env vars prefixed with VITE_ to the browser bundle.
// Treat the placeholder value the same as missing — avoids confusing 400 errors
const RAW_KEY = import.meta.env.VITE_PAGESPEED_API_KEY || "";
const PSI_API_KEY = RAW_KEY === "YOUR_API_KEY_HERE" ? "" : RAW_KEY;

// ─── Mini score pill used in Core Web Vitals row ─────────────────────────────
function ScorePill({ label, value, good }) {
  const color = good == null ? "var(--muted)" : good ? "#10b981" : "#f59e0b";
  return (
    <div style={{ background: "var(--card)", border: `1px solid ${good == null ? "var(--border)" : color + "33"}`, borderRadius: 10, padding: "10px 14px", minWidth: 100, textAlign: "center" }}>
      <p style={{ margin: "0 0 3px", fontSize: 18, fontWeight: 700, color, fontFamily: "'Sora', sans-serif" }}>{value}</p>
      <p style={{ margin: 0, fontSize: 10, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>{label}</p>
    </div>
  );
}

// ─── Small score gauge used for secondary scores ──────────────────────────────
function MiniGauge({ label, score, accent }) {
  const color = accent ?? (score >= 80 ? "#10b981" : score >= 60 ? "#f59e0b" : "#ef4444");
  return (
    <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: "16px 14px", display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <p style={{ margin: 0, fontSize: 10, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>{label}</p>
      <p style={{ margin: 0, fontSize: 28, fontWeight: 700, color, fontFamily: "'Sora', sans-serif" }}>{score ?? "—"}</p>
      <div style={{ width: "100%", height: 4, borderRadius: 4, background: "#ffffff0a", overflow: "hidden", marginTop: 4 }}>
        <div style={{ width: `${score ?? 0}%`, height: "100%", background: color, borderRadius: 4, transition: "width 1s ease" }} />
      </div>
    </div>
  );
}

// ─── SEO MODULE ───────────────────────────────────────────────────────────────
function SEOModule() {
  const [url, setUrl]         = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");
  const [data, setData]       = useState(null);   // parsed result from parsePSI()

  const request = useRef(null);
  useEffect(() => () => request.current?.abort(), []);

  function changeUrl(value) {
    request.current?.abort();
    request.current = null;
    setLoading(false);
    setUrl(value);
    setData(null);
    setError("");
  }

  const handleAnalyze = async () => {
    if (!url.trim() || request.current) return;
    const session = localStorage.getItem("token");
    const controller = new AbortController();
    request.current = controller;
    const timeout = setTimeout(() => controller.abort(), 120000);
    setLoading(true);
    setError("");
    setData(null);
    try {
      const target = normalizeTarget(url);
      const options = { signal: controller.signal, timeout: 20000 };
      const [mobile, desktop, page] = await Promise.all([
        fetchPSI(target, "mobile", PSI_API_KEY, controller.signal),
        fetchPSI(target, "desktop", PSI_API_KEY, controller.signal),
        api.post("/seo/page", { url: target }, options).then(res => res.data).catch(() => null),
      ]);
      if (controller.signal.aborted) throw new Error("Timed out");
      const base = parsePSI(mobile, desktop);
      const samePage = page?.finalUrl && new URL(page.finalUrl).href === new URL(base.analyzedUrl).href;
      const report = buildReport(base, samePage ? page : null, target);
      if (session !== localStorage.getItem("token")) return;
      clearTimeout(timeout);
      const answer = await api.post("/seo/advice", adviceInput(report), { ...options, timeout: 30000 }).catch(() => null);
      if (controller.signal.aborted) throw new Error("Timed out");
      report.advice = answer?.data?.advice || "";
      if (session !== localStorage.getItem("token")) return;
      setData(report);
      api.post("/records/seo", report).catch(() => console.warn("SEO report could not be saved"));
    } catch (err) {
      if (request.current !== controller) return;
      setError(controller.signal.aborted ? "PageSpeed timed out. Please retry." :
        err instanceof TypeError ? "Could not reach PageSpeed. Check your connection and retry." : err.message);
    } finally {
      clearTimeout(timeout);
      controller.abort();
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    }
  };

  const { seoScore, issues, checks, critical, warnings, info } = data ?? {};

  return (
    <div className="seo-panel" style={{ containerType: "inline-size", overflowWrap: "anywhere" }}>
      <style>{`
        @media (max-width: 540px) {
          .seo-layout > div:first-child { width: 60px !important; }
          .seo-layout > div:first-child span, .seo-layout nav button svg + svg { display: none; }
          .seo-layout > div:first-child button { justify-content: center !important; }
          .seo-layout > div:first-child > div:last-child { display: none; }
          .seo-layout main { padding: 12px !important; }
          .seo-layout header { overflow-x: auto; }
        }
        .seo-panel svg { flex-shrink: 0; }
        .seo-panel input, .seo-panel div, .seo-panel a { min-width: 0; }
        @container (max-width: 750px) {
          .seo-summary { grid-template-columns: 1fr !important; }
          .seo-scores { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
        }
        @container (max-width: 450px) {
          .seo-search { flex-direction: column; }
          .seo-search > button { min-height: 42px; justify-content: center; }
          .seo-issue { flex-wrap: wrap; }
        }
        @container (max-width: 330px) {
          .seo-scores, .seo-checks { grid-template-columns: 1fr !important; }
        }
      `}</style>
      <h2 style={{ margin: "0 0 20px", fontSize: 20, fontWeight: 700, color: "var(--text)", fontFamily: "'Sora', sans-serif" }}>SEO Analysis</h2>

      {/* ── URL Input bar ─────────────────────────────────────────────────── */}
      <div className="seo-search" style={{ display: "flex", gap: 10, marginBottom: 24 }}>
        <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 10, padding: "0 16px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--card)" }}>
          <Globe size={14} color="#6366f1" style={{ flexShrink: 0 }} />
          <input
            value={url}
            onChange={e => changeUrl(e.target.value)}
            onKeyDown={e => e.key === "Enter" && !loading && handleAnalyze()}
            placeholder="Enter website URL (e.g. example.com)"
            style={{
              flex: 1, background: "transparent", border: "none", outline: "none",
              color: "var(--text)", fontSize: 14, padding: "13px 0",
            }}
          />
          {url && (
            <button
              onClick={() => changeUrl("")}
              style={{ background: "none", border: "none", color: "var(--muted)", cursor: "pointer", fontSize: 16, lineHeight: 1, padding: 2 }}
              title="Clear"
            >✕</button>
          )}
        </div>
        <button
          onClick={handleAnalyze}
          disabled={loading || !url.trim()}
          style={{
            display: "flex", alignItems: "center", gap: 8,
            padding: "0 22px", borderRadius: 10, border: "none",
            background: loading ? "#4f46e566" : "linear-gradient(135deg, #6366f1, #8b5cf6)",
            color: "#fff", fontSize: 14, fontWeight: 600,
            cursor: loading || !url.trim() ? "not-allowed" : "pointer",
            opacity: !url.trim() ? 0.5 : 1,
            transition: "all 0.15s", whiteSpace: "nowrap",
            boxShadow: loading || !url.trim() ? "none" : "0 4px 16px #6366f140",
          }}
        >
          {loading
            ? <><Loader size={14} style={{ animation: "spin 1s linear infinite" }} />Analyzing…</>
            : <><Search size={14} />Analyze</>
          }
        </button>

      {loading && <p role="status" style={{ color: "var(--text-dim)", fontSize: 13 }}>
        Checking source HTML, mobile and desktop scores, and preparing AI recommendations. This may take a few minutes.
      </p>}
      </div>

      {/* ── Error banner ──────────────────────────────────────────────────── */}
      {error && (
        <div role="alert" style={{ borderRadius: 12, background: "#ef444410", border: "1px solid #ef444430", marginBottom: 20, overflow: "hidden" }}>
          {/* main error row */}
          <div style={{ padding: "13px 18px", display: "flex", alignItems: "flex-start", gap: 10 }}>
            <AlertCircle size={15} color="#ef4444" style={{ flexShrink: 0, marginTop: 1 }} />
            <div style={{ flex: 1 }}>
              <p style={{ margin: 0, fontSize: 13, color: "#fca5a5", fontWeight: 600 }}>
                {error.startsWith("RATE_LIMITED:") ? "API Quota Exceeded" :
                 error.startsWith("BAD_URL:")      ? "Invalid URL" :
                 error.startsWith("DNS:") ? "Domain lookup failed" :
                 error.startsWith("BLOCKED:") ? "Verification page detected" :
                 "Analysis Failed"}
              </p>
              <p style={{ margin: "3px 0 0", fontSize: 12, color: "#f87171", opacity: 0.8 }}>
                {error.replace(/^(RATE_LIMITED:|BAD_URL:|BLOCKED:|DNS:)\s*/, "")}
              </p>
            </div>
          </div>

          {/* Setup guide — shown only when rate limited */}
          {!PSI_API_KEY && error.startsWith("RATE_LIMITED:") && (
            <div style={{ borderTop: "1px solid #ef444422", padding: "14px 18px", background: "#0d0e14" }}>
              <p style={{ margin: "0 0 10px", fontSize: 12, fontWeight: 700, color: "#a5b4fc", display: "flex", alignItems: "center", gap: 6 }}>
                <Key size={12} /> How to configure your API key:
              </p>
              <ol style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
                {[
                  <>Go to <a href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer" style={{ color: "#a5b4fc" }}>console.cloud.google.com</a> and create or select a project.</>,
                  <>Enable the <strong style={{ color: "#e8e8f0" }}>PageSpeed Insights API</strong> from the API Library.</>,
                  <>Create an <strong style={{ color: "#e8e8f0" }}>API key</strong> under APIs &amp; Services → Credentials.</>,
                  <>Open <code style={{ background: "#ffffff0d", padding: "1px 6px", borderRadius: 4 }}>.env.local</code> in your project root.</>,
                  <>Replace <code style={{ background: "#ffffff0d", padding: "1px 6px", borderRadius: 4 }}>YOUR_API_KEY_HERE</code> with your actual key:</>,
                ].map((step, i) => (
                  <li key={i} style={{ fontSize: 12, color: "#a8a8c0", lineHeight: 1.6 }}>{step}</li>
                ))}
              </ol>
              <div style={{ marginTop: 10, padding: "8px 12px", borderRadius: 8, background: "#1a1b26", border: "1px solid #6366f133", fontFamily: "monospace", fontSize: 12, color: "#a5b4fc" }}>
                VITE_PAGESPEED_API_KEY=<span style={{ color: "#10b981" }}>AIzaSy…your_key_here</span>
              </div>
              <p style={{ margin: "10px 0 0", fontSize: 11, color: "#55556e" }}>
                Then <strong style={{ color: "#a8a8c0" }}>restart the dev server</strong> (<code style={{ background: "#ffffff0d", padding: "1px 5px", borderRadius: 4 }}>npm run dev</code>) for the new key to be picked up.
              </p>
            </div>
          )}
        </div>
      )}

      {data && (
        <>
            <div style={{ marginBottom: 20, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
              <CheckCircle2 size={13} color="#10b981" />
              <span style={{ fontSize: 12, whiteSpace: "nowrap", color: "var(--muted)" }}>Results for</span>
              <a href={data.analyzedUrl} target="_blank" rel="noopener noreferrer"
                style={{ fontSize: 12, color: "#a5b4fc", display: "flex", alignItems: "center", gap: 4, textDecoration: "none" }}>
                {data.analyzedUrl} <ExternalLink size={10} />
              </a>
              <PdfButton report={data} />
            </div>
          {/* ── Row 1: Overall Score / Technical Checks / Issues Summary ─────── */}
          {/* Exact same 3-column grid and card structure as original */}
          <div className="seo-summary" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 16 }}>

            {/* Overall SEO Score */}
            <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 20, display: "flex", flexDirection: "column", alignItems: "center" }}>
              <p style={{ margin: "0 0 4px", fontSize: 12, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Overall SEO Score</p>
              <ScoreGauge score={seoScore} />
                <p style={{ margin: "4px 0 0", fontSize: 11, color: "var(--muted)" }}>Mobile · PageSpeed Insights</p>
            </div>

            {/* Technical Checks */}
            <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 20 }}>
              <p style={{ margin: "0 0 12px", fontSize: 12, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Technical Checks</p>
              <div className="seo-checks" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {checks.map((c, i) => (
                  <div key={i} title={statusText(c.pass)} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: c.pass == null ? "var(--muted)" : c.pass ? "#10b981" : "#ef4444" }}>
                    {c.pass == null ? <Info size={13} aria-label="Not measured" /> : c.pass ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                    <span style={{ color: "var(--text-dim)" }}>{c.label}{c.pass == null && " (not tested)"}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Issues Summary */}
            <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 20 }}>
              <p style={{ margin: "0 0 12px", fontSize: 12, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Issues Summary</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 12, color: "#ef4444", display: "flex", alignItems: "center", gap: 5 }}><AlertCircle size={13} />Critical</span>
                  <span style={{ fontSize: 18, fontWeight: 700, color: "#ef4444", fontFamily: "'Sora', sans-serif" }}>{critical}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 12, color: "#f59e0b", display: "flex", alignItems: "center", gap: 5 }}><AlertCircle size={13} />Warnings</span>
                  <span style={{ fontSize: 18, fontWeight: 700, color: "#f59e0b", fontFamily: "'Sora', sans-serif" }}>{warnings}</span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 12, color: "#6366f1", display: "flex", alignItems: "center", gap: 5 }}><Info size={13} />Info</span>
                  <span style={{ fontSize: 18, fontWeight: 700, color: "#6366f1", fontFamily: "'Sora', sans-serif" }}>{info}</span>
                </div>
              </div>
            </div>
          </div>

            <div className="seo-scores" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginBottom: 16 }}>
              <MiniGauge label="Performance"     score={data.perfScore}    />
              <MiniGauge label="Accessibility"   score={data.a11yScore}    />
              <MiniGauge label="Best Practices"  score={data.bpScore}      />
              <MiniGauge label="Desktop Perf"    score={data.desktopPerf}  accent="#6366f1" />
            </div>
            <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: "16px 20px", marginBottom: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
                <p style={{ margin: 0, fontSize: 12, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Mobile Lab Metrics</p>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Zap size={12} color="#f59e0b" />
                  <span style={{ fontSize: 11, color: "var(--muted)" }}>via PageSpeed Insights</span>
                </div>
              </div>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <ScorePill label="LCP"   value={data.lcp} good={data.good.lcp} />
                <ScorePill label="TBT"   value={data.tbt} good={data.good.tbt} />
                <ScorePill label="CLS"   value={data.cls} good={data.good.cls} />
                <ScorePill label="FCP"   value={data.fcp} good={data.good.fcp} />
                <ScorePill label="TTFB"  value={data.ttfb} good={data.good.ttfb} />
                <ScorePill label="Speed Index" value={data.si} good={data.good.si} />
              </div>
            </div>
          {/* ── On-Page Issues table — identical structure to original ────────── */}
          <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, overflow: "hidden" }}>
            <div style={{ padding: "14px 20px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 14, fontWeight: 600, color: "var(--text)" }}>
                Detected Issues
              </span>
              <Badge color="gray">{issues.length} issues</Badge>
            </div>
            {!issues.length && <p style={{ padding: 16 }}>No issues found in the completed checks.</p>}
            {issues.map((issue, i) => (
              <div className="seo-issue" key={i} style={{ padding: "14px 20px", borderBottom: i < issues.length - 1 ? "1px solid var(--border)" : "none", display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: issue.type === "critical" ? "#ef4444" : issue.type === "warning" ? "#f59e0b" : "#6366f1", flexShrink: 0 }} />
                <div style={{ flex: 1, textAlign: "left" }}>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "var(--text)" }}>{issue.title}</p>
                  <p style={{ margin: "2px 0 0", fontSize: 11, color: "var(--muted)" }}>{issue.detail}</p>
                  <p style={{ fontSize: 12, color: "var(--text-dim)", marginTop: 6 }}>{issue.impact}</p>
                  <p style={{ fontSize: 12, color: "#a5b4fc", marginTop: 4 }}>How to fix · {issue.solution}</p>
                </div>
                <Badge color={issue.type === "critical" ? "red" : issue.type === "warning" ? "orange" : "blue"}>{issue.type}</Badge>
              </div>
            ))}
          </div>
          <SeoDetails report={data} />
        </>
      )}

      {/* ── Empty state when no analysis yet ─────────────────────────────── */}
      {!data && !loading && !error && (
        <div style={{ marginTop: 16, padding: "20px 24px", borderRadius: 12, background: "#6366f108", border: "1px solid #6366f120", display: "flex", alignItems: "center", gap: 12 }}>
          <Info size={16} color="#6366f1" style={{ flexShrink: 0 }} />
          <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
            Enter a URL above and click <strong style={{ color: "var(--text-dim)" }}>Analyze</strong> to fetch real SEO data via Google PageSpeed Insights.
            {!PSI_API_KEY && (
              <span style={{ marginLeft: 4 }}>
                Add your API key to <code style={{ background: "#ffffff10", padding: "1px 5px", borderRadius: 4, fontSize: 11 }}>.env.local</code> to avoid quota limits.
              </span>
            )}
          </p>
        </div>
      )}
    </div>
  );
}

export default SEOModule;
