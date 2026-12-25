import { useEffect, useState } from "react";
import api from "../services/api";
import { Search, Bell, Settings, LogOut } from "lucide-react";

export default function Header({ activeItem, handleLogout, navItems, setActive, collapsed, setCollapsed }) {
  const [panel,setPanel] = useState("");
  const [query,setQuery] = useState("");
  const [events,setEvents] = useState(null);
  const toggle = name => setPanel(panel === name ? "" : name);
  const matches = navItems.filter(item => item.label.toLowerCase().includes(query.toLowerCase().trim()));
  function open(item) {
    if (item) { setActive(item.key); setPanel(""); setQuery(""); }
  }
  useEffect(() => {
    if (panel !== "activity") return;
    const controller = new AbortController();
    api.get("/records/summary/activity",{signal:controller.signal})
      .then(({data})=>setEvents(data.activity))
      .catch(()=>{ if(!controller.signal.aborted) setEvents(false); });
    return ()=>controller.abort();
  },[panel]);
  return (
      <header style={{ height: 56, padding: "0 24px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0, background: "var(--surface)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {activeItem && <activeItem.icon size={16} color="#6366f1" />}
          <span style={{ fontSize: 15, fontWeight: 600, color: "var(--text)" }}>{activeItem?.label}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button className="header-tool" aria-label="Search features" onClick={()=>toggle("search")}><Search size={15}/><span className="search-label"> Search</span></button>
          <button className="header-tool" aria-label="Recent activity" onClick={()=>{setEvents(null);toggle("activity");}}><Bell size={15}/></button>
          <button className="header-tool" aria-label="Settings" onClick={()=>toggle("settings")}><Settings size={15}/></button>
          {panel && <div className="tools" onKeyDown={e=>{if(e.key==="Escape") setPanel("");}}>
            {panel==="search" && <>
              <input autoFocus placeholder="Find a feature" value={query} onChange={e=>setQuery(e.target.value)}
                onKeyDown={e=>{if(e.key==="Enter") open(matches[0]);}}/>
              {matches.map(item=><button key={item.key} onClick={()=>open(item)}>{item.label}</button>)}
              {!matches.length && "No matching features"}
            </>}
            {panel==="activity" && <><strong>Latest saves by feature</strong>
              {events===null ? "Loading..." : !events ? "Activity unavailable" : !events.length ? "No activity yet" :
                events.map(row=><small key={row._id}>{row._id} - {new Date(row.latest).toLocaleString()}</small>)}
            </>}
            {panel==="settings" && <label><input type="checkbox" checked={collapsed} onChange={e=>{
              setCollapsed(e.target.checked);
              localStorage.setItem("compactNav",e.target.checked?"yes":"no");
            }}/> Compact sidebar</label>}
            <button onClick={()=>setPanel("")}>Close</button>
          </div>}
          {/* Logout Button */}
          <button
            id="logout-btn"
            onClick={handleLogout}
            title="Logout"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "7px 14px",
              borderRadius: 8,
              border: "1px solid #ef444433",
              background: "#ef444411",
              color: "#fca5a5",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
              transition: "all 0.15s",
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = "#ef444422";
              e.currentTarget.style.borderColor = "#ef444466";
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = "#ef444411";
              e.currentTarget.style.borderColor = "#ef444433";
            }}
          >
            <LogOut size={13} />
            Logout
          </button>
        </div>
      </header>
  );
}
