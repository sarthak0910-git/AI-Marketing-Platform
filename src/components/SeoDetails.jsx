import { useState } from "react";
import { Download } from "lucide-react";

const card = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, marginTop: 16, padding: 20, textAlign: "left", fontSize: 13 };
const heading = { fontSize: 14, fontWeight: 600, marginBottom: 12, color: "var(--text)" };

export function SeoDetails({ report }) {
  return <>
    <section style={card}>
      <h3 style={heading}>On-Page SEO</h3>
      <p style={{ color: "var(--text-dim)", fontSize: 12 }}>{report.rows.length
        ? "Source HTML before JavaScript. Link checks sample up to five same-origin URLs without query strings."
        : "Public HTML unavailable. Only PageSpeed results are shown."}</p>
      <dl style={{ margin: 0 }}>
        {report.rows.map(([key,value]) => <div key={key} style={{ display: "flex", flexWrap: "wrap", gap: 10, padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
          <dt style={{ flex: "1 1 155px", color: "var(--text-dim)" }}>{key}</dt>
          <dd style={{ flex: "3 1 210px", margin: 0, minWidth: 0 }}>{value}</dd>
        </div>)}
      </dl>
    </section>
    <section style={card}>
      <h3 style={heading}>AI Recommendations</h3>
      <p style={{ whiteSpace: "pre-line", lineHeight: 1.8, color: "var(--text-dim)" }}>
        {report.advice || "Groq recommendations unavailable. See the verified findings and suggested fixes above."}
      </p>
    </section>
  </>;
}

export function PdfButton({ report }) {
  const [state, setState] = useState("");
  async function download() {
    setState("Preparing…");
    try {
      const { seoPdf } = await import("../services/seoPdf");
      seoPdf(report).save("Ignite-SEO-" + new URL(report.analyzedUrl).hostname + "-" + report.createdAt.slice(0,10) + ".pdf");
      setState("");
    } catch {
      setState("Retry PDF");
    }
  }
  return <button disabled={state === "Preparing…"} onClick={download}
    style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6, border: 0, borderRadius: 8, cursor: "pointer", color: "white", background: "#6366f1", padding: "9px 14px", fontSize: 12 }}>
    <Download size={14} />{state || "Download PDF"}
  </button>;
}
