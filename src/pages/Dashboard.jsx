import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, BarChart2, PenTool, Users, Zap, Lightbulb, Globe, Share2 } from "lucide-react";
import SEOModule from "./SEO";
import KeywordModule from "./Keywords";
import CompetitorModule from "./Competitors";
import ContentModule from "./Content";
import SocialModule from "./Social";
import AnalyticsModule from "./Analytics";
import AutomationModule from "./Automation";
import RecommendationsModule from "./Recommendations";
import Header from "../components/Header";
import Sidebar from "../components/Sidebar";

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
export default function Dashboard() {
  const navigate = useNavigate();
  const [active, setActive] = useState("analytics");
  const [collapsed, setCollapsed] = useState(false);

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
        body { background: var(--bg); color: var(--text); }
        ::-webkit-scrollbar { width: 4px; height: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #ffffff18; border-radius: 4px; }
      `}</style>
      <div style={{ display: "flex", height: "100vh", background: "var(--bg)", overflow: "hidden" }}>
        {/* Sidebar */}
        <Sidebar navItems={navItems} active={active} setActive={setActive} collapsed={collapsed} setCollapsed={setCollapsed} />

        {/* Main */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          {/* Header */}
          <Header activeItem={activeItem} handleLogout={handleLogout} />

          {/* Content */}
          <main style={{ flex: 1, overflowY: "auto", padding: 24 }}>
            {views[active]}
          </main>
        </div>
      </div>
    </>
  );
}
