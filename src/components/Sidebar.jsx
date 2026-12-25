import { ChevronRight, Menu, Flame } from "lucide-react";

export default function Sidebar({ navItems, active, setActive, collapsed, setCollapsed }) {
  return (
    <div style={{ width: collapsed ? 60 : 220, flexShrink: 0, background: "var(--surface)", borderRight: "1px solid var(--border)", display: "flex", flexDirection: "column", transition: "width 0.2s ease", overflow: "hidden" }}>
      {/* Logo */}
      <div style={{ padding: "18px 14px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
        <div style={{ width: 32, height: 32, borderRadius: 8, background: "linear-gradient(135deg, #6366f1, #8b5cf6)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <Flame size={16} color="#fff" />
        </div>
        {!collapsed && <span style={{ fontSize: 15, fontWeight: 700, color: "var(--text)", fontFamily: "'Sora', sans-serif", whiteSpace: "nowrap" }}>Ignite AI</span>}
      </div>
      {/* Nav */}
      <nav style={{ flex: 1, padding: "12px 8px", overflowY: "auto" }}>
        {navItems.map(({ key, label, icon: Icon }) => {
          const isActive = active === key;
          return (
            <button key={key} onClick={() => setActive(key)} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: collapsed ? "10px 14px" : "9px 12px", borderRadius: 8, border: "none", background: isActive ? "#6366f122" : "transparent", color: isActive ? "#a5b4fc" : "var(--muted)", cursor: "pointer", marginBottom: 2, transition: "all 0.15s", justifyContent: collapsed ? "center" : "flex-start" }}
              aria-label={label} title={collapsed ? label : undefined}>
              <Icon size={17} strokeWidth={isActive ? 2.2 : 1.8} style={{ flexShrink: 0 }} />
              {!collapsed && <span style={{ fontSize: 13, fontWeight: isActive ? 600 : 400, whiteSpace: "nowrap" }}>{label}</span>}
              {!collapsed && isActive && <ChevronRight size={12} style={{ marginLeft: "auto" }} />}
            </button>
          );
        })}
      </nav>
      {/* Collapse toggle */}
      <div style={{ padding: "12px 8px", borderTop: "1px solid var(--border)" }}>
        <button onClick={() => setCollapsed(!collapsed)} style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: collapsed ? "center" : "flex-start", gap: 8, padding: "8px 12px", borderRadius: 8, border: "none", background: "transparent", color: "var(--muted)", cursor: "pointer" }}>
          <Menu size={16} />
          {!collapsed && <span style={{ fontSize: 12 }}>Collapse</span>}
        </button>
      </div>
    </div>
  );
}
