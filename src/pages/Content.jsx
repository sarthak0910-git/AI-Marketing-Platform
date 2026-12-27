import { useState } from "react";
import { Target, Share2, FileText, Send, Loader, Sparkles, Bot } from "lucide-react";
import api from "../services/api";

export default function ContentModule() {
  const [contentType, setContentType] = useState("blog");
  const [topic, setTopic] = useState("");
  const [loading, setLoading] = useState(false);
  const [resultTopic, setResultTopic] = useState("");
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const types = [
    { key: "blog", label: "Blog Post", icon: FileText },
    { key: "social", label: "Social Media", icon: Share2 },
    { key: "ad", label: "Ad Copy", icon: Target },
    { key: "email", label: "Email", icon: Send },
  ];

  const prompts = {
    blog: (t) => `Write an SEO-optimized blog post outline for the topic: "${t}". Include: 1) A compelling H1 title, 2) Meta description (under 155 chars), 3) 5-7 H2 subheadings with brief descriptions, 4) 3 internal linking suggestions. Format clearly with labels.`,
    social: (t) => `Write 4 platform-specific social media posts for: "${t}". Create one each for Twitter/X (max 280 chars), LinkedIn (professional, 150-200 words), Instagram (engaging with hashtags), and Facebook (community-friendly). Label each clearly.`,
    ad: (t) => `Write Google Ads copy for: "${t}". Include: 3 Headlines (max 30 chars each), 2 Descriptions (max 90 chars each), and 2 Facebook Ad variations (headline + primary text). Label each element.`,
    email: (t) => `Write a marketing email for: "${t}". Include: Subject line (max 50 chars), Preview text (max 90 chars), Email body with opening hook, 3 key points, strong CTA, and sign-off. Label each section.`,
  };

  const generate = async () => {
    if (loading || !topic.trim()) return;

    setLoading(true);
    setNotice("");
    // Keep the last successful output until the next one arrives.
    setError(null);

    try {
      const res = await api.post("/content/generate-content", {
        topic,
        contentType,
        prompt: prompts[contentType](topic),
      });

      setResultTopic(topic);
      setResult(res.data.content);
      const { saved, drafts, workflowError } = res.data;
      setNotice(!saved ? "Generated, but not saved." : workflowError ? "Check Social Media. A workflow failed." :
        drafts ? "Social drafts created: " + drafts : "Saved");
    } catch (err) {
      console.error(err);
      setError("Generation failed. Please try again.");
    }

    setLoading(false);
  };


  const downloadPDF = async () => {
    if (!result) return;

    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF();


    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    const lines = doc.splitTextToSize(result, 180);
    for (let i = 0; i < lines.length; i += 52) {
      if (i) doc.addPage();
      doc.text(lines.slice(i, i + 52), 14, 16);
    }

    doc.save(resultTopic + ".pdf");
  };



  return (
    <div>
      <h2 style={{ margin: "0 0 20px", fontSize: 20, fontWeight: 700, color: "var(--text)", fontFamily: "'Sora', sans-serif" }}>AI Content Generator</h2>
      <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
        {types.map(({ key, label, icon: Icon }) => (
          <button disabled={loading} key={key} onClick={() => setContentType(key)} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 18px", borderRadius: 10, border: "1px solid", borderColor: contentType === key ? "#6366f1" : "var(--border)", background: contentType === key ? "#6366f122" : "var(--card)", color: contentType === key ? "#a5b4fc" : "var(--muted)", fontSize: 13, cursor: "pointer", fontWeight: contentType === key ? 600 : 400, transition: "all 0.15s" }}>
            <Icon size={14} />{label}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
        <input disabled={loading} value={topic} onChange={e => setTopic(e.target.value)} onKeyDown={e => e.key === "Enter" && generate()} placeholder={`Enter a topic or product for ${types.find(t => t.key === contentType)?.label.toLowerCase()}…`}
          style={{ flex: 1, padding: "12px 16px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--card)", color: "var(--text)", fontSize: 14, outline: "none" }} />
        {(topic || result) && <button type="button" disabled={loading} onClick={()=>{setTopic("");setResult(null);setResultTopic("");setError(null);setNotice("")}} style={{background:"transparent",color:"var(--text)",border:"1px solid var(--border)",borderRadius:10,padding:12,cursor:"pointer"}}>Clear</button>}
        <button onClick={generate} disabled={loading || !topic.trim()} style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 24px", borderRadius: 10, border: "none", background: loading ? "#4f46e566" : "#6366f1", color: "#fff", fontSize: 14, fontWeight: 600, cursor: loading || !topic.trim() ? "not-allowed" : "pointer", opacity: !topic.trim() ? 0.5 : 1, transition: "all 0.15s" }}>
          {loading ? <><Loader size={15} style={{ animation: "spin 1s linear infinite" }} />Generating…</> : <><Sparkles size={15} />Generate</>}
        </button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {result && (
        <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", display: "flex", alignItems: "center", gap: 6 }}><Bot size={15} color="#6366f1" />Generated Content</span>
            <div style={{ display: "flex", gap: 8 }}>
            <button onClick={async () => {
  try {
    await navigator.clipboard.writeText(result);
    alert("✅ Content Copied!");
  } catch (err) {
    console.error(err);
    alert("❌ Copy Failed");
  }
}} style={{ padding: "4px 12px", borderRadius: 8, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", fontSize: 11, cursor: "pointer" }}>
              Copy
            </button>

            <button onClick={downloadPDF} style={{ padding: "4px 12px", borderRadius: 8, border: "none", background: "#6366f1", color: "#fff", fontSize: 11, cursor: "pointer" }}>
              Download PDF
            </button>
          </div>
          </div>
          <pre style={{ textAlign:"left", overflowWrap:"anywhere", margin: 0, fontSize: 13, color: "var(--text-dim)", whiteSpace: "pre-wrap", lineHeight: 1.7, fontFamily: "inherit" }}>{result}</pre>
        </div>
      )}
      {error && <div style={{ padding: 16, borderRadius: 10, background: "#ef444422", border: "1px solid #ef444444", color: "#fca5a5", fontSize: 13 }}>{error}</div>}
      {!result && !loading && !error && (
        <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 32, textAlign: "center" }}>
          <Sparkles size={32} color="#6366f1" style={{ marginBottom: 12 }} />
          <p style={{ margin: "0 0 6px", fontSize: 15, fontWeight: 600, color: "var(--text)" }}>AI-Powered Content Generation</p>
          <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>Enter a topic above and click Generate to create professional marketing content instantly.</p>
        </div>
      )}
    </div>
  );
}
