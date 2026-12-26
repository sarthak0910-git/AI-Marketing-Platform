import WebsiteReport from "./WebsiteReport";
import { useEffect, useState } from "react";
import { Globe } from "lucide-react";
import api from "../services/api";

export default function GoogleAnalytics() {
  const [status,setStatus] = useState(null);
  const [items,setItems] = useState(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(()=>new URLSearchParams(location.search).get("ga4")==="failed"
    ? "Google connection cancelled or expired. Try again." : "");

  useEffect(()=>{
    const controller = new AbortController();
    const opts = {signal:controller.signal};
    async function load() {
      const {data} = await api.get("/ga4",opts);
      setStatus(data);
      if (data.linked && data.configured) setItems((await api.get("/ga4/properties",opts)).data);
    }
    load().catch(()=>{
      if (!controller.signal.aborted) setError("Unable to load Google Analytics. Check the server or reconnect.");
    });
    return ()=>controller.abort();
  },[]);

  async function act(action) {
    setBusy(true);
    setError("");
    try {
      if (action==="connect") {
        const {data} = await api.post("/ga4/connect");
        location.assign(data.url);
      } else if (action==="disconnect") {
        await api.delete("/ga4");
        setStatus({...status,linked:false,property:null});
        setItems(null);
      } else {
        await api.put("/ga4/property",{id:action});
        setStatus({...status,property:action});
      }
    } catch { setError("Could not save this change. Check your permissions and retry."); }
    finally { setBusy(false); }
  }

  const current = items?.find(p=>p.id===status?.property);
  return <><article>
    <Globe color="#9887ff"/>
    <h3>Google Analytics 4</h3>
    {error && <p role="alert">{error}</p>}
    {!status && !error && <p>Checking connection...</p>}
    {status && <>
      <p>Read-only access to Google Analytics properties and reports.</p>
      {!status.configured && <p>Google OAuth setup is pending on this server.</p>}
      {status.linked && <>
        <p>{current ? "Selected property: "+current.name : "Google connected. Choose a property below."}</p>
        {items?.length===0 && <p>No GA4 properties found for this Google account.</p>}
        {items && items.length>0 && <div className="planner">
          <select aria-label="GA4 property" disabled={busy} value={current?.id || ""}
            onChange={e=>act(e.target.value)}>
            <option value="" disabled>Select a GA4 property</option>
            {items.map(p=><option key={p.id} value={p.id}>{p.account} / {p.name} ({p.id})</option>)}
          </select>
        </div>}
        <p>Disconnect removes this workspace's stored connection. You can also revoke access in your Google account.</p>
      </>}
      <div className="planner">
        <button disabled={busy || !status.configured} onClick={()=>act("connect")}>
          {status.linked?"Reconnect Google":"Connect Google Analytics"}
        </button>
        {status.linked && <button disabled={busy} onClick={()=>act("disconnect")}>Disconnect</button>}
      </div>
    </>}
  </article>
    {current && <WebsiteReport key={current.id} property={current.id} name={current.name}/>}
  </>;
}
