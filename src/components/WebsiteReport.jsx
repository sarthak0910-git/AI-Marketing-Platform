import { useEffect, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Sparkles, Download } from "lucide-react";
import api from "../services/api";
import { format, groups, reportRows, download } from "../services/ga4Export";

function day(offset=0){
  const date=new Date();
  date.setDate(date.getDate()-offset);
  return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
const preset=n=>({start:day(n-1),end:day()});

export default function WebsiteReport({property,name}){
  const [days,setDays]=useState(30);
  const [range,setRange]=useState(()=>preset(30));
  const [refresh,setRefresh]=useState(0);
  const {start,end}=range;
  const valid=start>="2000-01-01" && end>=start && end<=day() && Date.parse(end)-Date.parse(start)<=365*86400000;
  return <>
    <div className="planner">
      {[7,30,90,0].map(n=><button key={n} aria-pressed={days===n} onClick={()=>{
        setDays(n);
        if(n) setRange(preset(n));
      }}>{n?"Last "+n+" days":"Custom"}</button>)}
      {!days && ["start","end"].map(key=><input type="date" aria-label={key+" date"} key={key}
        min="2000-01-01" max={day()} value={range[key]} onChange={e=>setRange({...range,[key]:e.target.value})}/>)}
      <button onClick={()=>{if(days) setRange(preset(days));setRefresh(refresh+1);}}>Refresh</button>
    </div>
    {valid ? <Results key={[property,start,end,refresh].join("-")} {...{property,name,start,end}}/>
      : <p role="alert">Select a valid range of up to 366 days ending by today.</p>}
  </>;
}

function Breakdown({title,rows,metric}){
  const max=Math.max(1,...rows.map(r=>r[metric]));
  return <article>
    <h3>{title}</h3>
    <small>Top 10 by {metric==="sessions"?"sessions":"views"}</small>
    {!rows.length && <p>No data returned for this breakdown.</p>}
    {rows.map(r=><div key={r.label} style={{marginTop:12}}>
      <div className="wa-row" style={{overflowWrap:"anywhere",border:0}}>
        <span>{r.label || "(not set)"}</span><b>{format(metric,r[metric])}</b>
      </div>
      <div style={{background:"#ffffff0f",borderRadius:6,marginTop:5}}>
        <div style={{width:(100*r[metric]/max)+"%",height:5,borderRadius:6,background:"linear-gradient(90deg,#7665ed,#42c6af)"}}/>
      </div>
    </div>)}
  </article>;
}

function Results({property,name,start,end}){
  const [report,setReport]=useState(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [advice,setAdvice]=useState("");
  useEffect(()=>{
    const controller=new AbortController();
    const timer=setTimeout(()=>{
      api.get("/ga4/report",{params:{property,start,end},signal:controller.signal})
        .then(r=>setReport(r.data)).catch(e=>{
          if(!controller.signal.aborted) setError(e.response?.data?.message || "Report unavailable. Refresh to retry.");
        });
    },250);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[property,start,end]);

  async function action(type){
    setBusy(true);
    setError("");
    try {
      if(type==="ai"){
        const response=await api.post("/ga4/recommendations",{property,start,end});
        setAdvice(response.data.advice);
      } else await download(type,reportRows(report,name,advice));
    } catch(e){setError(e.response?.data?.message || "Action failed. Please retry.");}
    finally {setBusy(false);}
  }
  if(!report) return <p role="status">{error || "Loading Google Analytics reports..."}</p>;
  const s=report.summary;
  const cards=[["totalUsers","Users"],["sessions","Sessions"],["screenPageViews","Page views"],["bounceRate","Bounce rate"]];
  const conversions=[["keyEvents","Key events"],["ecommercePurchases","Purchases"],["purchaseRevenue","Purchase revenue"]];
  const card=([metric,title])=><article key={metric}>{title}
    <strong style={{overflowWrap:"anywhere"}}>{format(metric,s[metric],report.currency)}</strong>
  </article>;
  return <>
    <p>{start} to {end} &middot; {report.zone || "Property time"} &middot; Google Analytics 4</p>
    {report.limited && <p>Google may have limited, grouped or sampled these results.</p>}
    {!s ? <article><h3>Waiting for data</h3>
      <p>GA4 returned no activity for this period. Check the website tag or select another date range.</p>
    </article> : <>
      <div className="wa-grid">{cards.map(card)}</div>
      <article>
        <h3>Traffic over time</h3>
        <p><span style={{color:"#ab98ff"}}>Users</span> / <span style={{color:"#40dabc"}}>Sessions</span> &middot; Days reported by Google</p>
        {report.daily.length ? <ResponsiveContainer width="100%" height={250}>
          <AreaChart data={report.daily} margin={{right:20,top:10}}>
            <CartesianGrid vertical={false} stroke="#ffffff12"/>
            <XAxis dataKey="label" tickFormatter={v=>v.slice(4,6)+"/"+v.slice(6)} minTickGap={25} stroke="#aaaac4"/>
            <YAxis allowDecimals={false} stroke="#aaaac4"/>
            <Tooltip contentStyle={{background:"#13141c",borderColor:"#38384a"}}/>
            <Area dataKey="sessions" name="Sessions" stroke="#40dabc" fill="#40dabc" fillOpacity={0.1} dot={report.daily.length===1}/>
            <Area dataKey="totalUsers" name="Users" stroke="#ab98ff" fill="#8566ff" fillOpacity={0.2} dot={report.daily.length===1}/>
          </AreaChart>
        </ResponsiveContainer> : <p>No daily data returned.</p>}
      </article>
      <div className="wa-details">
        {groups.map(([key,title,metric])=><Breakdown key={key} title={title} rows={report[key]} metric={metric}/>)}
        <article><h3>Conversion tracking</h3>{conversions.map(card)}
          <small>Only recorded events are shown. Zero can also mean tracking is missing.</small>
        </article>
      </div>
      <article>
        <h3><Sparkles size={16}/> AI recommendations</h3>
        <p style={{whiteSpace:"pre-wrap"}}>{advice || "Generate suggestions by sharing aggregate traffic and conversion totals with Groq. No page paths or visitor identifiers are included."}</p>
        <div className="planner"><button disabled={busy || !s.sessions} onClick={()=>action("ai")}>Generate recommendations</button></div>
      </article>
    </>}
    <div className="planner">
      <button disabled={busy} onClick={()=>action("pdf")}><Download size={13}/> Download PDF</button>
      <button disabled={busy} onClick={()=>action("csv")}>Export CSV</button>
      {busy && <span role="status">Preparing...</span>}
    </div>
    {error && <p role="alert">{error}</p>}
  </>;
}
