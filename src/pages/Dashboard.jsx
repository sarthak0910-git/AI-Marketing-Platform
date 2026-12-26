import { lazy, Suspense, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, BarChart2, PenTool, Users, Zap, Lightbulb, Globe, Share2 } from "lucide-react";
import Header from "../components/Header";
import Sidebar from "../components/Sidebar";

const SEOModule = lazy(() => import("./SEO"));
const KeywordModule = lazy(() => import("./Keywords"));
const CompetitorModule = lazy(() => import("./Competitors"));
const ContentModule = lazy(() => import("./Content"));
const SocialModule = lazy(() => import("./Social"));
const AnalyticsModule = lazy(() => import("./Analytics"));
const AutomationModule = lazy(() => import("./Automation"));
const RecommendationsModule = lazy(() => import("./Recommendations"));

// ─── NAVIGATION ──────────────────────────────────────────────────────────────

const navItems = [
  { key: "seo", label: "SEO Analysis", icon: Globe },
  { key: "keywords", label: "Keywords", icon: Search },
  { key: "content", label: "AI Content", icon: PenTool },
  { key: "social", label: "Social Media", icon: Share2 },
  { key: "analytics", label: "Analytics", icon: BarChart2 },
  { key: "competitors", label: "Competitors", icon: Users },
  { key: "automation", label: "Automation", icon: Zap },
  { key: "recommendations", label: "AI Insights", icon: Lightbulb },
];

// ─── DASHBOARD ────────────────────────────────────────────────────────────────
export default function Dashboard({owner}) {
  const navigate = useNavigate();
  const [active, setActive] = useState("analytics");
  const [collapsed, setCollapsed] = useState(() => window.innerWidth < 760 || localStorage.getItem("compactNav") === "yes");

  const views = {
    seo: <SEOModule />, keywords: <KeywordModule />, content: <ContentModule />,
    social: <SocialModule />, analytics: <AnalyticsModule />, competitors: <CompetitorModule />,
    automation: <AutomationModule />, recommendations: <RecommendationsModule />,
  };

  const activeItem = navItems.find(n => n.key === active);

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;600;700&family=DM+Sans:wght@400;500;600&display=swap');
        @keyframes spin { to { transform: rotate(360deg); } }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        :root {
          --bg: #0d0e14;
          --surface: #13141c;
          --card: #1a1b26;
          --border: #ffffff0f;
          --text: #e8e8f0;
          --text-dim: #a8a8c0;
          --muted: #666688;
          font-family: 'DM Sans', sans-serif;
        }
        .planner, .activity { display:flex; flex-wrap:wrap; gap:10px; margin:12px 0 20px; }
        .planner-note { color:var(--text-dim); font-size:14px; margin-bottom:14px; }
        .planner > *, .plan-day button, .activity span, .tools button, .tools input {
          background:var(--card); color:var(--text); padding:9px; border:1px solid var(--border); border-radius:8px;
          font:inherit; font-size:13px; max-width:100%; color-scheme:dark;
        }
        .planner textarea { flex:1 1 240px; min-height:78px; }
        .plan-day { min-width:0; min-height:64px; border:1px solid var(--border); }
        .plan-day button { width:100%; overflow-wrap:anywhere; }
        .plan-day[aria-current] { outline:1px solid #818cf8; }
        .planner button,.plan-day button,.tools button { cursor:pointer; }
        .planner button:hover,.plan-day button:hover,.tools button:hover { background:#4338ca; }
        .header-tool { background:var(--card); color:var(--text-dim); border:1px solid var(--border); border-radius:8px; padding:8px; cursor:pointer; }
        .tools { position:absolute; right:10px; top:52px; background:var(--surface); padding:16px;
          display:grid; gap:10px; z-index:10; width:min(320px,90vw); border:1px solid #434460; border-radius:12px; }
        @media(max-width:760px) {
          header { padding:0 5px !important; }
          header > div:first-child,header .search-label { display:none !important; }
          main { padding:10px !important; }
          .stats { grid-template-columns:1fr !important; }
          main > div > div[style*="display: flex"] { flex-wrap:wrap; }
        }
        body { background: var(--bg); color: var(--text); }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #ffffff18; border-radius: 4px; }
      `}</style>
      <div className={active === "seo" ? "seo-layout" : undefined} style={{ display: "flex", height: "100vh", background: "var(--bg)", overflow: "hidden" }}>
        {/* Sidebar */}
        <Sidebar navItems={navItems} active={active} setActive={setActive} collapsed={collapsed} setCollapsed={setCollapsed} />

        {/* Main */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          {/* Header */}
          <Header navItems={navItems} setActive={setActive} collapsed={collapsed} setCollapsed={setCollapsed} activeItem={activeItem} handleLogout={handleLogout} />

          {/* Content */}
          <main key={active} style={{ flex: 1, overflowY: "auto", padding: 24 }}>
            <Suspense fallback={<p role="status">Loading...</p>}>
              {owner && <a href="/admin" style={{display:"inline-block",color:"#afa4ff",marginBottom:16}}>← Owner console</a>}
              {views[active]}
            </Suspense>
          </main>
        </div>
      </div>
    </>
  );
}
