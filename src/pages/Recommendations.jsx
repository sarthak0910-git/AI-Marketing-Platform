import { useEffect, useState } from "react";
import { ArrowUpRight, Hash, Flame, Send } from "lucide-react";
import Badge from "../components/Badge";
import api from "../services/api";
import "./insights.css";

const labels = { seo:"SEO", keywords:"Keywords", competitors:"Competitors", content:"AI Content", campaigns:"Campaigns", posts:"Social Media", workflows:"Automation" };
const date = value => new Date(value).toLocaleString();
const steps = { suggested:["Apply","planned"], planned:["Mark done","done"], done:["Reopen","planned"] };
const ranges = ["Days 1–7","Days 8–14","Days 15–21","Days 22–28","Days 29–30"];

export default function RecommendationsModule() {
  const [sources,setSources] = useState([]);
  const [plans,setPlans] = useState([]);
  const [selected,setSelected] = useState({});
  const [id,setId] = useState("");
  const [busy,setBusy] = useState("load");
  const [error,setError] = useState("");
  const [question,setQuestion] = useState("");
  const [chat,setChat] = useState([]);
  const [retry,setRetry] = useState(0);
  const plan = plans.find(p=>p.id===id);
  const recommendations = plan?.tasks || [];
  const ids = Object.values(selected).filter(Boolean);
  const groups = Object.keys(labels).filter(kind=>sources.some(s=>s.kind===kind));

  useEffect(()=>{
    const controller = new AbortController();
    api.get("/insights",{signal:controller.signal,timeout:18000}).then(({data})=>{
      if (controller.signal.aborted) return;
      setSources(data.sources);
      setPlans(data.plans);
      const latest = data.plans[0];
      setId(latest?.id || "");
      const defaults = latest?.sources || data.sources.slice(0,1);
      setSelected(Object.fromEntries(defaults.filter(s=>data.sources.some(r=>r.id===s.id)).map(s=>[s.kind,s.id])));
    }).catch(()=>{
      if (!controller.signal.aborted) setError("Could not load your reports. Retry or check the backend connection.");
    }).finally(()=>{ if (!controller.signal.aborted) setBusy(""); });
    return ()=>controller.abort();
  },[retry]);

  function switchPlan(next) {
    setId(next);
    const sourceList = plans.find(p=>p.id===next)?.sources;
    if (sourceList) setSelected(Object.fromEntries(sourceList.filter(s=>sources.some(r=>r.id===s.id)).map(s=>[s.kind,s.id])));
    setChat([]);
    setQuestion("");
    setError("");
  }

  async function run(action, callback) {
    if (busy) return;
    setBusy(action);
    setError("");
    try { await callback(); }
    catch (e) { setError(e.response?.data?.message || "Request failed. Please retry."); }
    finally { setBusy(""); }
  }

  function generate() {
    run("plan",async()=>{
      const {data} = await api.post("/insights",{ids},{timeout:90000});
      setPlans(previous=>[data,...previous].slice(0,10));
      switchPlan(data.id);
    });
  }
  function update(index,status) {
    run("task",async()=>{
      const {data} = await api.patch("/insights/"+id+"/tasks/"+index,{status});
      setPlans(previous=>previous.map(p=>p.id===data.id ? data : p));
    });
  }
  function ask(event) {
    event.preventDefault();
    if (!question.trim()) return;
    run("chat",async()=>{
      const {data} = await api.post("/insights/chat",{id:id||null,question:question.trim(),history:chat.slice(-6)},{timeout:60000});
      setChat(previous=>[...previous,{role:"user",text:question.trim()},{role:"assistant",text:data.text}]);
      setQuestion("");
    });
  }
  const impactColor = { High: "#10b981", Medium: "#f59e0b", Low: "#6366f1" };
  const effortColor = { Low: "#10b981", Medium: "#f59e0b", High: "#ef4444" };
  return (
    <div className="insights">
      <h2 style={{ margin: "0 0 20px", fontSize: 20, fontWeight: 700, color: "var(--text)", fontFamily: "'Sora', sans-serif" }}>AI Recommendations</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(200px,100%),1fr))", gap: 14, marginBottom: 20 }}>
        <div style={{ background: "linear-gradient(135deg, #6366f122 0%, #8b5cf622 100%)", border: "1px solid #6366f144", borderRadius: 12, padding: 18 }}>
          <Flame size={20} color="#f59e0b" style={{ marginBottom: 10 }} />
          <p style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 700, color: "var(--text)", fontFamily: "'Sora', sans-serif" }}>{recommendations.length}</p>
          <p style={{ margin: 0, fontSize: 12, color: "var(--muted)" }}>Recommendations in this plan</p>
        </div>
        <div style={{ background: "linear-gradient(135deg, #10b98122 0%, #06b6d422 100%)", border: "1px solid #10b98144", borderRadius: 12, padding: 18 }}>
          <ArrowUpRight size={20} color="#10b981" style={{ marginBottom: 10 }} />
          <p style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 700, color: "var(--text)", fontFamily: "'Sora', sans-serif" }}>{recommendations.filter(t=>t.impact==="High" && t.status!=="done").length}</p>
          <p style={{ margin: 0, fontSize: 12, color: "var(--muted)" }}>High-impact tasks remaining</p>
        </div>
        <div style={{ background: "linear-gradient(135deg, #f59e0b22 0%, #ef444422 100%)", border: "1px solid #f59e0b44", borderRadius: 12, padding: 18 }}>
          <Hash size={20} color="#6366f1" style={{ marginBottom: 10 }} />
          <p style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 700, color: "var(--text)", fontFamily: "'Sora', sans-serif" }}>{recommendations.filter(t=>t.status==="done").length}</p>
          <p style={{ margin: 0, fontSize: 12, color: "var(--muted)" }}>Tasks completed</p>
        </div>
      </div>
      {busy==="load" && <p role="status">Loading saved reports…</p>}
      {error && <div role="alert">{error} {!sources.length && <button onClick={()=>{setBusy("load");setError("");setRetry(v=>v+1);}}>Retry</button>}</div>}
      {busy!=="load" && <section>
        <h3>Plan sources</h3>
        {sources.length ? <>
          <p>Choose reports for the same project. Generate sends selected summaries to Groq. Use the latest 10 records per module.</p>
          <div className="insight-sources">
            {groups.map(kind=><label key={kind}>{labels[kind]}
              <select disabled={!!busy} value={selected[kind]||""} onChange={e=>setSelected({...selected,[kind]:e.target.value})}>
                <option value="">Skip this source</option>
                {sources.filter(s=>s.kind===kind).map(s=><option key={s.id} value={s.id}>{s.label} · {date(s.date)}</option>)}
              </select>
            </label>)}
          </div>
          <button className="primary" disabled={!!busy || !ids.length} onClick={generate}>{busy==="plan"?"Building your plan…":"Generate insights"}</button>
        </> : <p>No saved reports available. Run SEO Analysis, research a keyword, compare websites or create content to get personalized recommendations.</p>}
        {plans.length>0 && <label>Saved plans
          <select value={id} disabled={!!busy} onChange={e=>switchPlan(e.target.value)}>
            {plans.map(p=><option key={p.id} value={p.id}>{date(p.createdAt)} · {p.sources.map(s=>s.label).join(" / ")}</option>)}
          </select>
        </label>}
      </section>}
      {plan && <>
        <section>
          <h3>Marketing overview</h3>
          <p>{plan.summary}</p>
          <p>AI suggestions and impact ratings are estimates. Check the evidence before acting.</p>
          <details><summary>Evidence for this plan</summary>
            {plan.sources.map(s=><div key={s.id}><strong>{labels[s.kind]} · {s.label} · {date(s.date)}</strong>
              {Object.entries(s.facts).map(([name,value])=><p key={name}>{name.replace(/([a-z])([A-Z])/g,"$1 $2")} · {Array.isArray(value) ? value.map(v=>typeof v==="string"?v:v.page+" (SEO "+(v.seo??"N/A")+")").join(", ") || "None recorded" : String(value??"Unavailable")}</p>)}
            </div>)}
          </details>
        </section>
      <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, overflow: "hidden" }}>
        <div style={{ padding: "14px 20px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: "var(--text)" }}>Top Recommendations</span>
          <span style={{ fontSize: 12, color: "var(--muted)" }}>Estimated impact, then effort</span>
        </div>
        {recommendations.map((rec, i) => (
          <div className="insight-task" key={i} style={{ padding: "16px 20px", borderBottom: i < recommendations.length - 1 ? "1px solid var(--border)" : "none", display: "flex", alignItems: "center", gap: 14 }}>
            <span style={{ width: 22, height: 22, borderRadius: "50%", background: "#ffffff12", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: "var(--muted)", flexShrink: 0 }}>{i + 1}</span>
            <div style={{ flex: 1 }}>
              <p style={{ margin: "0 0 4px", fontSize: 13, fontWeight: 600, color: "var(--text)" }}>{rec.title}</p>
              <Badge color="purple">{labels[rec.source]}</Badge>
              <p>{rec.action}</p>
              <p><b>Verify</b> · {rec.verify}</p>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <span style={{ fontSize: 11, color: impactColor[rec.impact] }}>↑ {rec.impact} impact</span>
              <span style={{ fontSize: 11, color: effortColor[rec.effort] }}>⚡ {rec.effort} effort</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: "#10b981" }}>{rec.status}</span>
            </div>
            <button disabled={!!busy} onClick={()=>update(i,steps[rec.status][1])} style={{ padding: "6px 14px", borderRadius: 8, border: "1px solid #6366f144", background: "#6366f111", color: "#a5b4fc", fontSize: 11, cursor: "pointer", fontWeight: 600 }}>{steps[rec.status][0]}</button>
          </div>
        ))}
      </div>
      <p>Apply adds a task to this plan. Website edits and publishing remain manual.</p>
        <section>
          <h3>Content strategy</h3>
          <p>{plan.content}</p>
        </section>
        <section key={plan.id}>
          <h3>Weekly strategy &amp; 30-day action plan</h3>
          {ranges.map((range,i)=><details key={range} open={i===0}>
            <summary>{range} · {plan.weeks[i] || "Review and next steps"}</summary>
            <ol start={i*7+1}>{plan.days.slice(i*7,i*7+7).map((day,j)=><li key={j}>{day}</li>)}</ol>
          </details>)}
        </section>
      </>}
      <section>
        <h3>Marketing assistant</h3>
        <p>{plan?"Ask Groq about the displayed plan and its saved evidence.":"Ask a general marketing question or generate a plan for personalized answers."} Chat stays in this view.</p>
        <div aria-live="polite">{chat.map((turn,i)=><p key={i} className="insight-turn"><strong>{turn.role==="user"?"You":"Ignite AI"}</strong>{"\n"}{turn.text}</p>)}</div>
        <form onSubmit={ask}>
          <input aria-label="Marketing question" placeholder="What should I prioritize next?" value={question} maxLength={800} disabled={!!busy} onChange={e=>setQuestion(e.target.value)}/>
          <button className="primary" disabled={!!busy || !question.trim()}><Send size={14}/> {busy==="chat"?"Thinking…":"Ask"}</button>
          {chat.length>0 && <button type="button" disabled={!!busy} onClick={()=>setChat([])}>Clear chat</button>}
        </form>
        {busy==="chat" && <p role="status">Preparing your answer…</p>}
      </section>
    </div>
  );
}
