import { useSavedItems } from "../data/mockData";
import { Zap, Plus, Play, Pause } from "lucide-react";
import Badge from "../components/Badge";
import preview from "../data/automationWorkflows";

export default function AutomationModule() {
  const automationWorkflows = useSavedItems("workflows", preview);
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "var(--text)", fontFamily: "'Sora', sans-serif" }}>Marketing Automation</h2>
        <button style={{ padding: "8px 18px", borderRadius: 10, border: "1px solid var(--border)", background: "#6366f1", color: "#fff", fontSize: 13, cursor: "pointer", fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}><Plus size={14} />New Workflow</button>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {automationWorkflows.map(wf => (
          <div key={wf.id} style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 18, display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: wf.active ? "#6366f122" : "#ffffff0a", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Zap size={18} color={wf.active ? "#6366f1" : "#666"} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                <span style={{ fontSize: 14, fontWeight: 600, color: "var(--text)" }}>{wf.name}</span>
                <Badge color={wf.active ? "green" : "gray"}>{wf.active ? "Active" : "Paused"}</Badge>
              </div>
              <span style={{ fontSize: 12, color: "var(--muted)" }}>Trigger: {wf.trigger} • {wf.steps} steps</span>
            </div>
            <div style={{ display: "flex", gap: 20, textAlign: "center" }}>
              <div>
                <p style={{ margin: "0 0 2px", fontSize: 18, fontWeight: 700, color: "var(--text)", fontFamily: "'Sora', sans-serif" }}>{wf.runs}</p>
                <p style={{ margin: 0, fontSize: 10, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Runs</p>
              </div>
              <div>
                <p style={{ margin: "0 0 2px", fontSize: 18, fontWeight: 700, color: wf.active ? "#10b981" : "var(--muted)", fontFamily: "'Sora', sans-serif" }}>{wf.active ? `${wf.success}%` : "—"}</p>
                <p style={{ margin: 0, fontSize: 10, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>Success</p>
              </div>
            </div>
            <button style={{ padding: "7px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", cursor: "pointer" }}>{wf.active ? <Pause size={14} /> : <Play size={14} />}</button>
          </div>
        ))}
      </div>
    </div>
  );
}
