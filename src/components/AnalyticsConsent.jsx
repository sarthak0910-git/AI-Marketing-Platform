import { useEffect, useState } from "react";
import { applyChoice, choice, saveChoice } from "../services/siteAnalytics";

export default function AnalyticsConsent() {
  const [open, setOpen] = useState(() => !choice());
  useEffect(() => {
    const sync = () => applyChoice(choice());
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function decide(value) {
    saveChoice(value);
    setOpen(false);
  }

  const button = { color: "#eeeaff", background: "#282440", border: "1px solid #685999",
    borderRadius: 8, padding: "8px 12px", cursor: "pointer", fontSize: 13 };
  return <aside aria-label="Analytics preferences" style={{position:"fixed", bottom:12, right:12,
    zIndex:1000, width:"fit-content", maxWidth:"min(370px, 94vw)", textAlign:"left"}}>
    {open ? <div style={{background:"#191a25", color:"#eeeaff", padding:18, borderRadius:14,
      boxShadow:"0 6px 30px #0006", font:"14px/1.5 system-ui"}}>
      <strong>Optional analytics</strong>
      <p style={{margin:"8px 0 14px"}}>Allow Google Analytics cookies to measure page visits and interactions on Ignite AI? Google receives usage and device information. You can change your choice anytime in Cookie settings.</p>
      <button style={button} onClick={()=>decide("deny")}>Decline</button>{" "}
      <button style={button} onClick={()=>decide("allow")}>Allow analytics</button>
    </div> : <button style={button} onClick={()=>setOpen(true)}>Cookie settings</button>}
  </aside>;
}
