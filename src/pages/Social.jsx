import { useSavedItems } from "../data/mockData";
import { useState } from "react";
import { Users, Globe, Hash, Clock, Plus, MoreHorizontal, Share2 } from "lucide-react";
import Badge from "../components/Badge";
import preview from "../data/scheduledPosts";
import PlatformTag from "../components/PlatformTag";

const platformIcons = {
  Share2: <Share2 size={14} />,
  Users: <Users size={14} />,
  Hash: <Hash size={14} />,
  Globe: <Globe size={14} />,
};
const platformColors = {
  Share2: "#1d9bf0",
  Users: "#0a66c2",
  Hash: "#e1306c",
  Globe: "#1877f2",
};
export default function SocialModule() {
  const scheduledPosts = useSavedItems("posts", preview);
  const [view, setView] = useState("queue");
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "var(--text)", fontFamily: "'Sora', sans-serif" }}>Social Media Management</h2>
        <div style={{ display: "flex", gap: 6 }}>
          {["queue", "calendar"].map(v => (
            <button key={v} onClick={() => setView(v)} style={{ padding: "7px 16px", borderRadius: 8, border: "1px solid", borderColor: view === v ? "#6366f1" : "var(--border)", background: view === v ? "#6366f133" : "transparent", color: view === v ? "#a5b4fc" : "var(--muted)", fontSize: 12, cursor: "pointer", fontWeight: view === v ? 600 : 400, textTransform: "capitalize" }}>{v}</button>
          ))}
          <button style={{ padding: "7px 16px", borderRadius: 8, border: "1px solid var(--border)", background: "#6366f1", color: "#fff", fontSize: 12, cursor: "pointer", fontWeight: 600, display: "flex", alignItems: "center", gap: 5 }}><Plus size={13} />New Post</button>
        </div>
      </div>
      {view === "queue" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {scheduledPosts.map(post => (
            <div key={post.id} style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 16, display: "flex", gap: 14, alignItems: "flex-start" }}>
              <div style={{ width: 36, height: 36, borderRadius: 8, background: platformColors[post.platform] + "22", display: "flex", alignItems: "center", justifyContent: "center", color: platformColors[post.platform], flexShrink: 0 }}>
                {platformIcons[post.platform]}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <PlatformTag platformColors={platformColors} platformIcons={platformIcons} platform={post.platform} />
                  <Badge color={post.status === "scheduled" ? "green" : "gray"}>{post.status}</Badge>
                  {post.image && <Badge color="blue">Image</Badge>}
                </div>
                <p style={{ margin: "0 0 6px", fontSize: 13, color: "var(--text-dim)", lineHeight: 1.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{post.content}</p>
                <span style={{ fontSize: 11, color: "var(--muted)", display: "flex", alignItems: "center", gap: 4 }}><Clock size={11} />{post.time}</span>
              </div>
              <button style={{ padding: "5px 8px", borderRadius: 6, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", cursor: "pointer" }}><MoreHorizontal size={14} /></button>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 20 }}>
          <p style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 600, color: "var(--text)" }}>June 2025</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2 }}>
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => (
              <div key={d} style={{ padding: "6px 4px", textAlign: "center", fontSize: 10, color: "var(--muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em" }}>{d}</div>
            ))}
            {Array.from({ length: 35 }, (_, i) => {
              const day = i - 1;
              const hasPosts = [1, 2, 4, 6, 9, 11, 13, 14, 16, 18, 21, 23, 25, 28].includes(day);
              const isToday = day === 0;
              return (
                <div key={i} style={{ aspectRatio: "1", padding: 4, borderRadius: 8, background: isToday ? "#6366f133" : "transparent", border: isToday ? "1px solid #6366f155" : "1px solid transparent", cursor: "pointer", transition: "background 0.15s" }}
                  onMouseEnter={e => !isToday && (e.currentTarget.style.background = "#ffffff06")}
                  onMouseLeave={e => !isToday && (e.currentTarget.style.background = "transparent")}>
                  {day > 0 && day <= 30 && (
                    <>
                      <p style={{ margin: 0, fontSize: 11, color: isToday ? "#a5b4fc" : "var(--text-dim)", fontWeight: isToday ? 700 : 400 }}>{day}</p>
                      {hasPosts && <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#10b981", marginTop: 2 }} />}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
