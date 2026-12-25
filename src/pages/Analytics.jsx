import { useEffect, useState } from "react";
import api from "../services/api";
import { AreaChart, Area, PieChart, Pie, Cell, RadarChart, Radar, PolarGrid, PolarAngleAxis, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Activity, Users, TrendingDown, Eye } from "lucide-react";
import analyticsData from "../data/analyticsData";
import engagementData from "../data/engagementData";
import StatCard from "../components/StatCard";

const channelData = [
  { name: "Organic", value: 38, color: "#10b981" },
  { name: "Social", value: 24, color: "#6366f1" },
  { name: "Direct", value: 18, color: "#f59e0b" },
  { name: "Paid", value: 13, color: "#ef4444" },
  { name: "Referral", value: 7, color: "#8b5cf6" },
];
export default function AnalyticsModule() {
  const [activity,setActivity] = useState(null);
  useEffect(()=>{
    const controller = new AbortController();
    api.get("/records/summary/activity",{signal:controller.signal})
      .then(({data})=>setActivity(data.activity))
      .catch(()=>{if(!controller.signal.aborted) setActivity(false);});
    return ()=>controller.abort();
  },[]);
  return (
    <div>
      <h2 style={{ margin: "0 0 20px", fontSize: 20, fontWeight: 700, color: "var(--text)", fontFamily: "'Sora', sans-serif" }}>Analytics Dashboard</h2>
      <strong>Saved items in your workspace</strong>
      <div className="activity">{activity===null ? "Loading..." : !activity ? "Activity unavailable" :
        !activity.length ? "No saved items yet" : activity.map(row=><span key={row._id}>{row._id} · {row.count}</span>)}</div>
      <p className="planner-note">Sample website traffic and engagement below. No web analytics provider connected.</p>
      <div className="stats" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, marginBottom: 24 }}>
        <StatCard label="Sessions" value="87.4K" change={12.4} icon={Activity} accent="#6366f1" />
        <StatCard label="Unique Users" value="52.1K" change={8.7} icon={Users} accent="#10b981" />
        <StatCard label="Pageviews" value="241K" change={15.2} icon={Eye} accent="#f59e0b" />
        <StatCard label="Bounce Rate" value="48.3%" change={-6.1} icon={TrendingDown} accent="#ef4444" />
      </div>
      <div className="stats" style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16, marginBottom: 16 }}>
        <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 20 }}>
          <p style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 600, color: "var(--text)" }}>Traffic Over Time (30 Days)</p>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={analyticsData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="gs" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gu" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#ffffff0a" />
              <XAxis dataKey="day" tick={{ fontSize: 10, fill: "#888" }} interval={6} />
              <YAxis tick={{ fontSize: 10, fill: "#888" }} />
              <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
              <Area type="monotone" dataKey="sessions" stroke="#6366f1" fill="url(#gs)" strokeWidth={2} name="Sessions" />
              <Area type="monotone" dataKey="users" stroke="#10b981" fill="url(#gu)" strokeWidth={2} name="Users" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 20 }}>
          <p style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 600, color: "var(--text)" }}>Channel Attribution</p>
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie data={channelData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={3} dataKey="value">
                {channelData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
              </Pie>
              <Tooltip formatter={(v) => `${v}%`} contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {channelData.map((c, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 11, color: "var(--muted)", display: "flex", alignItems: "center", gap: 6 }}>
                  <span style={{ width: 8, height: 8, borderRadius: 2, background: c.color, display: "inline-block" }} />{c.name}
                </span>
                <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text)" }}>{c.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 20 }}>
        <p style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 600, color: "var(--text)" }}>Engagement Radar</p>
        <ResponsiveContainer width="100%" height={200}>
          <RadarChart data={engagementData}>
            <PolarGrid stroke="#ffffff12" />
            <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11, fill: "#888" }} />
            <Radar name="Performance" dataKey="val" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} strokeWidth={2} />
            <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
          </RadarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
