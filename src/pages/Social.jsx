import { usePlanner, networks } from "../data/mockData";
import { useState } from "react";
import { Users, Globe, Hash, Clock, Plus, MoreHorizontal, Share2 } from "lucide-react";
import Badge from "../components/Badge";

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
export default function SocialModule({visible=true}) {
  const { items: scheduledPosts, busy, error, save } = usePlanner("posts",visible);
  const [editing, setEditing] = useState(null);
  const [month, setMonth] = useState(new Date());
  const year = month.getFullYear(), index = month.getMonth();
  const offset = (new Date(year,index,1).getDay()+6)%7;
  const days = new Date(year,index+1,0).getDate();
  const dateKey = d => [d.getFullYear(),d.getMonth(),d.getDate()].join("-");
  const localTime = d => new Date(+d - d.getTimezoneOffset()*60000).toISOString().slice(0,16);
  async function submit(e) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    const date = new Date(form.time);
    if (await save({ ...form, time:date.toISOString(), content:form.content.trim() }, editing.id)) {
      setMonth(date);
      setEditing(null);
    }
  }
  const [view, setView] = useState("queue");
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "var(--text)", fontFamily: "'Sora', sans-serif" }}>Social Media Management</h2>
        <div style={{ display: "flex", gap: 6 }}>
          {["queue", "calendar"].map(v => (
            <button key={v} onClick={() => setView(v)} style={{ padding: "7px 16px", borderRadius: 8, border: "1px solid", borderColor: view === v ? "#6366f1" : "var(--border)", background: view === v ? "#6366f133" : "transparent", color: view === v ? "#a5b4fc" : "var(--muted)", fontSize: 12, cursor: "pointer", fontWeight: view === v ? 600 : 400, textTransform: "capitalize" }}>{v}</button>
          ))}
          <button disabled={busy||!!editing} onClick={() => setEditing({})} style={{ padding: "7px 16px", borderRadius: 8, border: "1px solid var(--border)", background: "#6366f1", color: "#fff", fontSize: 12, cursor: "pointer", fontWeight: 600, display: "flex", alignItems: "center", gap: 5 }}><Plus size={13} />New Post</button>
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {busy && <p role="status">Loading…</p>}
      <p className="planner-note">Plan posts here. Publishing to external networks is manual.</p>
      {editing && <form className="planner" onSubmit={submit} key={editing.id || editing.time || "new"}>
        <select aria-label="Network" name="platform" defaultValue={editing.platform || "Share2"}>
          {Object.entries(networks).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <textarea required maxLength={20000} aria-label="Post content" name="content" placeholder="Write a post" defaultValue={editing.content}/>
        <input required aria-label="Local date and time" name="time" type="datetime-local"
          defaultValue={localTime(isNaN(Date.parse(editing.time)) ? new Date() : new Date(editing.time))}/>
        <select name="status" aria-label="Status" defaultValue={editing.status || "draft"}>
          <option value="draft">Draft</option><option value="scheduled">Scheduled</option>
        </select>
        <button disabled={busy}>Save</button>
        <button type="button" disabled={busy} onClick={()=>setEditing(null)}>Cancel</button>
      </form>}
      {!busy && !scheduledPosts.length && <p>No posts yet. Select New Post to start.</p>}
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
                <span style={{ fontSize: 11, color: "var(--muted)", display: "flex", alignItems: "center", gap: 4 }}><Clock size={11} />{isNaN(Date.parse(post.time)) ? post.time : new Date(post.time).toLocaleString()}</span>
              </div>
              <button disabled={busy||!!editing} aria-label="Edit post" onClick={()=>setEditing(post)} style={{ padding: "5px 8px", borderRadius: 6, border: "1px solid var(--border)", background: "transparent", color: "var(--muted)", cursor: "pointer" }}><MoreHorizontal size={14} /></button>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 20 }}>
          <p style={{ margin: "0 0 16px", fontSize: 14, fontWeight: 600, color: "var(--text)" }}><button aria-label="Previous month" onClick={()=>setMonth(new Date(year,index-1,1))}>Previous</button>
            {" "}{month.toLocaleString(undefined,{month:"long",year:"numeric"})}{" "}
            <button aria-label="Next month" onClick={()=>setMonth(new Date(year,index+1,1))}>Next</button></p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2 }}>
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => (
              <div key={d} style={{ padding: "6px 4px", textAlign: "center", fontSize: 10, color: "var(--muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em" }}>{d}</div>
            ))}
            {Array.from({ length: Math.ceil((days+offset)/7)*7 }, (_, i) => {
              const day = i - offset + 1;
              const date = new Date(year,index,day,12);
              const posts = scheduledPosts.filter(p=>dateKey(new Date(p.time))===dateKey(date));
              const isToday = dateKey(date) === dateKey(new Date());
              if(day<1 || day>days) return <div key={i}/>;
              return (
                <div key={i} className="plan-day" aria-current={isToday ? "date" : undefined}
                  ><button disabled={!!editing} onClick={()=>setEditing({time:date.toISOString()})}>{day} +
                  </button>
                  {posts.map(post=><button disabled={!!editing} key={post.id} title={post.content} onClick={()=>setEditing(post)}>
                    {networks[post.platform]} · {post.content.slice(0,30)}
                  </button>)}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
