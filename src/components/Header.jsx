import { Search, Bell, Settings, LogOut } from "lucide-react";

export default function Header({ activeItem, handleLogout }) {
  return (
      <header style={{ height: 56, padding: "0 24px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0, background: "var(--surface)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {activeItem && <activeItem.icon size={16} color="#6366f1" />}
          <span style={{ fontSize: 15, fontWeight: 600, color: "var(--text)" }}>{activeItem?.label}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 14px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--card)", color: "var(--muted)" }}>
            <Search size={13} />
            <span style={{ fontSize: 13 }}>Search…</span>
          </div>
          <button style={{ width: 34, height: 34, borderRadius: 8, border: "1px solid var(--border)", background: "var(--card)", color: "var(--muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Bell size={15} /></button>
          <button style={{ width: 34, height: 34, borderRadius: 8, border: "1px solid var(--border)", background: "var(--card)", color: "var(--muted)", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Settings size={15} /></button>
          <div style={{ width: 34, height: 34, borderRadius: "50%", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, color: "#fff", cursor: "pointer" }}>JD</div>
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
