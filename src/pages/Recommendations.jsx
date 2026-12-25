import { ArrowUpRight, Hash, Flame } from "lucide-react";
import Badge from "../components/Badge";
import recommendations from "../data/recommendations";

export default function RecommendationsModule() {
  const impactColor = { High: "#10b981", Medium: "#f59e0b", Low: "#6366f1" };
  const effortColor = { Low: "#10b981", Medium: "#f59e0b", High: "#ef4444" };
  return (
    <div>
      <h2 style={{ margin: "0 0 20px", fontSize: 20, fontWeight: 700, color: "var(--text)", fontFamily: "'Sora', sans-serif" }}>AI Recommendations</h2>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, marginBottom: 20 }}>
        <div style={{ background: "linear-gradient(135deg, #6366f122 0%, #8b5cf622 100%)", border: "1px solid #6366f144", borderRadius: 12, padding: 18 }}>
          <Flame size={20} color="#f59e0b" style={{ marginBottom: 10 }} />
          <p style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 700, color: "var(--text)", fontFamily: "'Sora', sans-serif" }}>12</p>
          <p style={{ margin: 0, fontSize: 12, color: "var(--muted)" }}>Actionable opportunities identified this week</p>
        </div>
        <div style={{ background: "linear-gradient(135deg, #10b98122 0%, #06b6d422 100%)", border: "1px solid #10b98144", borderRadius: 12, padding: 18 }}>
          <ArrowUpRight size={20} color="#10b981" style={{ marginBottom: 10 }} />
          <p style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 700, color: "var(--text)", fontFamily: "'Sora', sans-serif" }}>+18.4K</p>
          <p style={{ margin: 0, fontSize: 12, color: "var(--muted)" }}>Potential monthly traffic from top picks</p>
        </div>
        <div style={{ background: "linear-gradient(135deg, #f59e0b22 0%, #ef444422 100%)", border: "1px solid #f59e0b44", borderRadius: 12, padding: 18 }}>
          <Hash size={20} color="#6366f1" style={{ marginBottom: 10 }} />
          <p style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 700, color: "var(--text)", fontFamily: "'Sora', sans-serif" }}>247</p>
          <p style={{ margin: 0, fontSize: 12, color: "var(--muted)" }}>Trending hashtags tracked across platforms</p>
        </div>
      </div>
      <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, overflow: "hidden" }}>
        <div style={{ padding: "14px 20px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: "var(--text)" }}>Top Recommendations</span>
          <span style={{ fontSize: 12, color: "var(--muted)" }}>Ranked by impact × effort</span>
        </div>
        {recommendations.map((rec, i) => (
          <div key={i} style={{ padding: "16px 20px", borderBottom: i < recommendations.length - 1 ? "1px solid var(--border)" : "none", display: "flex", alignItems: "center", gap: 14 }}>
            <span style={{ width: 22, height: 22, borderRadius: "50%", background: "#ffffff12", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: "var(--muted)", flexShrink: 0 }}>{i + 1}</span>
            <div style={{ flex: 1 }}>
              <p style={{ margin: "0 0 4px", fontSize: 13, fontWeight: 600, color: "var(--text)" }}>{rec.title}</p>
              <Badge color="purple">{rec.category}</Badge>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <span style={{ fontSize: 11, color: impactColor[rec.impact] }}>↑ {rec.impact} impact</span>
              <span style={{ fontSize: 11, color: effortColor[rec.effort] }}>⚡ {rec.effort} effort</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#10b981" }}>{rec.traffic}</span>
            </div>
            <button style={{ padding: "6px 14px", borderRadius: 8, border: "1px solid #6366f144", background: "#6366f111", color: "#a5b4fc", fontSize: 11, cursor: "pointer", fontWeight: 600 }}>Apply</button>
          </div>
        ))}
      </div>
    </div>
  );
}
