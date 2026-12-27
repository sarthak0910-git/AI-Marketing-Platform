import { useState, useEffect } from "react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import GoogleAnalytics from "../components/GoogleAnalytics";
import { Activity } from "lucide-react";
import api from "../services/api";
import "./Analytics.css";

const labels = {
  content:"AI content", seo:"SEO audits", keywords:"Keyword reports", posts:"Social posts",
  competitors:"Competitor reports", workflows:"Workflows", insights:"Saved insights", campaigns:"Campaigns"
};
const shift = (day,n) => new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10);
const today = () => new Date().toISOString().slice(0,10);
function period(days) {
  const end = today();
  return {start:shift(end,1-days),end};
}

function Change({value,previous}) {
  const pct = previous ? (value-previous)*100/previous : 0;
  return <small style={{color:value>previous?"#36d7ac":value<previous?"#ff9292":"#aaaac4"}}>
    {previous ? (pct>0?"+":"")+Number(pct.toFixed(1))+"%" : value?"New":"No change"} vs {previous}
  </small>;
}

function Report({start,end,visible}) {
  const [data,setData] = useState(null);
  useEffect(()=>{
    if(!visible)return;
    const controller = new AbortController();
    api.get("/records/summary/history",{params:{start,end},signal:controller.signal})
      .then(r=>{if(!controller.signal.aborted) setData(r.data);})
      .catch(()=>{if(!controller.signal.aborted) setData(false);});
    return ()=>controller.abort();
  },[start,end,visible]);
  if(data===null) return <p role="status">Loading activity...</p>;
  if(!data) return <p role="alert">Could not load activity. Refresh to retry.</p>;

  const days = (Date.parse(end)-Date.parse(start))/86400000+1;
  const stride = Math.ceil(days/100);
  const trend = Array.from({length:Math.ceil(days/stride)},(_,i)=>({
    date:shift(start,i*stride),Current:0,Previous:0
  }));
  const counts = Object.fromEntries(Object.keys(labels).map(k=>[k,{Current:0,Previous:0}]));
  const total = {Current:0,Previous:0};
  for(const {_id:{kind,day},count} of data.daily) {
    const key = day<start?"Previous":"Current";
    const offset = (Date.parse(day)-Date.parse(start))/86400000+(day<start?days:0);
    trend[Math.floor(offset/stride)][key]+=count;
    counts[kind][key]+=count;
    total[key]+=count;
  }
  return <>
    <p>{start} to {end} vs {shift(start,-days)} to {shift(start,-1)} (UTC)</p>
    <div className="wa-grid">
      {Object.entries(labels).map(([kind,label])=><article key={kind}>
        {label}<strong>{counts[kind].Current}</strong>
        <Change value={counts[kind].Current} previous={counts[kind].Previous}/>
      </article>)}
    </div>
    <div className="wa-details">
      <article>
        <h3><Activity size={17}/> Saved items &middot; {total.Current}</h3>
        <Change value={total.Current} previous={total.Previous}/>
        <p>By creation date, excluding deleted items</p>
        {!total.Current && <p>No saved items in this period.</p>}
        {!!(total.Current+total.Previous) && <>
          <p><span style={{color:"#a898ff"}}>Current</span> / <span style={{color:"#36d7ac"}}>Previous</span> &middot; {stride===1?"Daily":stride+"-day groups"}</p>
          <ResponsiveContainer width="100%" height={225}>
            <AreaChart data={trend} margin={{right:16,top:10}}>
              <CartesianGrid vertical={false} stroke="#ffffff12"/>
              <XAxis dataKey="date" tickFormatter={v=>v.slice(5)} minTickGap={24} stroke="#aaaac4"/>
              <YAxis width={35} allowDecimals={false} stroke="#aaaac4"/>
              <Tooltip contentStyle={{background:"#13141c",borderColor:"#38384a"}} labelFormatter={v=>v ? v+" vs "+shift(v,-days) : ""}/>
              <Area dataKey="Previous" stroke="#36d7ac" fill="#36d7ac" fillOpacity={0.08} dot={days===1}/>
              <Area dataKey="Current" stroke="#9581ff" fill="#7964ff" fillOpacity={0.24} dot={days===1}/>
            </AreaChart>
          </ResponsiveContainer>
        </>}
      </article>
      <article><h3>Recent activity</h3>
        {!data.recent.length && <p>No items saved in this period.</p>}
        {data.recent.map(item=><div className="wa-row" key={item._id}>
          {labels[item.kind]}<small>{item.createdAt.slice(0,16).replace("T"," ")} UTC</small>
        </div>)}
      </article>
    </div>
  </>;
}

export default function AnalyticsModule({visible=true}) {
  const [website,setWebsite] = useState(()=>new URLSearchParams(location.search).has("ga4"));
  const [opened,markOpened]=useState(website);
  const [preset,setPreset] = useState(30);
  const [range,setRange] = useState(()=>period(30));
  const {start,end} = range;
  return <section className="wa">
    <h2>Analytics Dashboard</h2>
    <div className="planner">
      <button aria-pressed={!website} onClick={()=>setWebsite(false)}>My Activity</button>
      <button aria-pressed={website} onClick={()=>{markOpened(true);setWebsite(true)}}>Website Analytics</button>
    </div>
    <div hidden={!website}>{opened && <GoogleAnalytics/>}</div>
    <div hidden={website}>
      <div className="planner">
        {[7,30,90,0].map(n=><button key={n} aria-pressed={preset===n} onClick={()=>{
          setPreset(n);
          if(n) setRange(period(n));
        }}>{n?"Last "+n+" days":"Custom"}</button>)}
        {!preset && ["start","end"].map(key=><input key={key} type="date" aria-label={key+" date"} min="1000-01-01" max={today()}
          value={range[key]} onChange={e=>setRange({...range,[key]:e.target.value})}/>)}
      </div>
      {start && end && start>="1000-01-01" && start<=end && end<=today() && end.length===10 && start.length===10
        ? <Report visible={visible&&!website} key={start+end} start={start} end={end}/>
        : <p role="alert">Choose a valid start and end date through today (UTC).</p>}
    </div>
  </section>;
}
