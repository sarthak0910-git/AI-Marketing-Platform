import { useState, useEffect, useCallback } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  AreaChart,
  Area,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import {
  Flame,
  LayoutDashboard,
  Users,
  Globe,
  Shield,
  Activity,
  Sparkles,
  Wallet,
  ArrowUpRight,
  RefreshCw,
  Expand,
} from "lucide-react";
import api from "../services/api";
import { download } from "../services/ga4Export";
import "./Owner.css";

const menu = [
  ["Overview", LayoutDashboard],
  ["People", Users],
  ["Web traffic", Globe],
  ["Usage & health", Activity],
  ["Security", Shield],
  ["AI insights", Sparkles],
  ["Billing", Wallet],
];
const palette = [
  "#9681ff",
  "#40dbbd",
  "#f7b950",
  "#65b8ff",
  "#fa7f9c",
  "#a4ce62",
  "#dd98ff",
  "#7794e8",
  "#48c7db",
];
const day = (ago = 0) =>
  new Date(Date.now() - ago * 86400000).toISOString().slice(0, 10);
const preset = (n) => ({ start: day(n - 1), end: day() });
const stamp = (d) => (d ? new Date(d).toLocaleString() : "—");
const num = (n) => (n == null ? "—" : n.toLocaleString("en-IN"));
const err = (e) =>
  e.response?.data?.message || "Report unavailable. Retry in a moment.";
export default function Owner() {
  const [allowed, allow] = useState(null),
    [ticket, set] = useState(""),
    [msg, say] = useState("");
  useEffect(() => {
    const c = new AbortController();
    api
      .get("/admin/access", { signal: c.signal })
      .then((r) => allow(r.data.owner))
      .catch(() => {
        if (!c.signal.aborted) allow(false);
      });
    return () => c.abort();
  }, []);
  useEffect(() => {
    if (!ticket) return;
    const timer = setTimeout(() => set(""), 900000);
    return () => clearTimeout(timer);
  }, [ticket]);
  const request = useCallback(
    async (path, params = {}, method = "get") => {
      try {
        return (
          await api({
            url: "/admin/" + path,
            method,
            headers: { "X-Owner-Ticket": ticket },
            ...(method === "get" ? { params } : { data: params }),
          })
        ).data;
      } catch (e) {
        if (e.response?.status === 403) set("");
        throw e;
      }
    },
    [ticket],
  );
  async function unlock(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    e.target.reset();
    say("Verifying…");
    try {
      set((await api.post("/admin/unlock", data)).data.ticket);
      say("");
    } catch (e) {
      say(
        e.response?.status === 429
          ? "Too many attempts. Retry in 10 minutes."
          : err(e),
      );
    }
  }
  if (allowed === null) return null;

  if (!allowed) return <Navigate replace to="/workspace" />;
  return (
    <div className="owner">
      {ticket ? (
        <Console request={request} lock={() => set("")} />
      ) : (
        <form className="unlock" onSubmit={unlock}>
          <Flame color="#9985ff" size={36} />
          <small>IGNITE AI / OWNER</small>
          <h1>Unlock your console</h1>
          <label>
            Account password
            <input
              autoComplete="current-password"
              name="password"
              type="password"
              required
            />
          </label>
          <label>
            Authenticator code
            <input
              name="code"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              required
            />
          </label>
          <button className="on">Verify & open</button>
          <Link to="/workspace">Open workspace</Link>
          <span role="status">{msg}</span>
        </form>
      )}
    </div>
  );
}
function Card({ title, children }) {
  return (
    <section>
      <div className="line">
        <h3>{title}</h3>
        <button
          aria-label={"Expand " + title}
          onClick={(e) =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : e.currentTarget.closest("section").requestFullscreen?.()
          }
        >
          <Expand size={14} />
        </button>
      </div>
      {children}
    </section>
  );
}
function Bars({ title, rows, metric = "count", donut = false }) {
  const sum = rows.reduce((n, r) => n + (r[metric] || 0), 0);

  const stops = rows.map((r, i) => {
    const start = sum
      ? rows.slice(0, i).reduce((n, v) => n + (100 * v[metric]) / sum, 0)
      : 0;
    const end = start + (sum ? (100 * r[metric]) / sum : 0);
    return palette[i % palette.length] + " " + start + "% " + end + "%";
  });
  return (
    <Card title={title}>
      {!sum ? (
        <p>No recorded activity</p>
      ) : (
        <div className={donut ? "ringGrid" : ""}>
          {donut && (
            <div
              className="ring"
              style={{ background: "conic-gradient(" + stops.join(",") + ")" }}
            >
              <b>{num(sum)}</b>
            </div>
          )}
          <div>
            {rows.map((r, i) => (
              <div key={i} className="bar">
                <div className="line">
                  <span>
                    {donut && (
                      <i style={{ background: palette[i % palette.length] }} />
                    )}
                    {r.label ?? r._id}
                  </span>
                  <strong>{num(r[metric])}</strong>
                </div>
                {!donut && (
                  <div>
                    <div
                      style={{
                        width:
                          (100 * r[metric]) /
                            Math.max(...rows.map((v) => v[metric])) +
                          "%",
                      }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
function Trend({ data, keys }) {
  return (
    <Card title={keys.join("  /  ")}>
      <ResponsiveContainer width="100%" height={235}>
        <AreaChart
          data={data}
          margin={{ top: 18, right: 12, bottom: 0, left: -20 }}
        >
          <CartesianGrid
            stroke="#303044"
            strokeDasharray="3 5"
            vertical={false}
          />
          <XAxis
            dataKey="date"
            tickFormatter={(s) => s.slice(-5)}
            minTickGap={24}
          />
          <YAxis allowDecimals={false} />
          <Tooltip
            contentStyle={{
              background: "#181825",
              border: "1px solid #42415a",
            }}
          />
          {keys.map((k, i) => (
            <Area
              key={k}
              type="monotone"
              dataKey={k}
              stroke={palette[i]}
              fill={palette[i]}
              fillOpacity={0.12}
              strokeWidth={2}
              isAnimationActive={false}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </Card>
  );
}
function Stats({ items }) {
  return (
    <div className="stats7">
      {Object.entries(items).map(([key, value]) => (
        <section key={key}>
          <small>{key}</small>
          <b>{num(value)}</b>
        </section>
      ))}
    </div>
  );
}
function Log({ rows }) {
  return (
    <div className="log7">
      {!rows.length && <p>No events in this period</p>}
      {rows.map((r) => (
        <div key={r._id}>
          <span>
            {r.name || r.actor || "Anonymous"} {r.target && "→ " + r.target}
          </span>
          <strong>
            {r.action} · {r.feature}
          </strong>
          <span>{stamp(r.at)}</span>
          <span style={{ color: r.status >= 400 ? "#ff9f96" : "#55dfbe" }}>
            {r.status}
          </span>
        </div>
      ))}
    </div>
  );
}
function People({ request, dates }) {
  const [query, search] = useState(""),
    [page, go] = useState(0),
    [users, list] = useState([]),
    [detail, show] = useState(null),
    [error, say] = useState(""),
    [version, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(
      () =>
        request("users", { q: query, page })
          .then((r) => {
            if (active) list(r);
          })
          .catch((e) => {
            if (active) say(err(e));
          }),
      250,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [request, query, page, version]);
  async function action(u, change) {
    try {
      if (change) {
        if (
          !window.confirm(
            (u.suspended ? "Reactivate " : "Suspend ") + u.email + "?",
          )
        )
          return;
        await request("users/" + u._id, { suspended: !u.suspended }, "patch");
        refresh((n) => n + 1);
      } else
        show({ user: u.name, rows: await request("users/" + u._id, dates) });
    } catch (e) {
      say(err(e));
    }
  }
  return (
    <>
      <Card title="Registered accounts">
        <input
          type="search"
          placeholder="Search by name or email"
          onChange={(e) => {
            search(e.target.value);
            go(0);
          }}
        />
        <p>{error}</p>
        {users.map((u) => (
          <div key={u._id} className="line person">
            <div>
              {u.name} · {u.email}
              <br />
              <small>
                Joined {stamp(u.createdAt)} · Last login {stamp(u.lastLogin)}
              </small>
            </div>
            <div>
              <button onClick={() => action(u)}>Activity</button>
              <button onClick={() => action(u, true)}>
                {u.suspended ? "Reactivate" : "Suspend"}
              </button>
            </div>
          </div>
        ))}
        <button disabled={!page} onClick={() => go(page - 1)}>
          Previous
        </button>{" "}
        {page + 1}{" "}
        <button disabled={users.length < 25} onClick={() => go(page + 1)}>
          Next
        </button>
      </Card>
      {detail && (
        <Card title={detail.user + " · Latest 100 events"}>
          <Log rows={detail.rows} />
        </Card>
      )}
    </>
  );
}
function Traffic({ report }) {
  const s = report.summary || {};
  return (
    <>
      <Stats
        items={{
          Visitors: s.totalUsers,
          Sessions: s.sessions,
          Views: s.screenPageViews,
          "Bounce rate":
            s.bounceRate == null ? null : (100 * s.bounceRate).toFixed(1) + "%",
        }}
      />
      <p>
        Ignite AI · {report.zone} {report.limited && " · Limited data"}{" "}
        {!s.sessions && " · Waiting for traffic"}
      </p>
      <div className="duo">
        <Trend
          keys={["users", "sessions"]}
          data={report.daily.map((r) => ({
            date: r.label.replace(/(....)(..)(..)/, "$1-$2-$3"),
            users: r.totalUsers,
            sessions: r.sessions,
          }))}
        />
        <Bars
          title="Top channels · sessions"
          rows={report.channels}
          metric="sessions"
          donut
        />
        {["pages", "devices", "countries", "cities"].map((k) => (
          <Bars
            key={k}
            title={"Top " + k}
            rows={report[k]}
            metric={k === "pages" ? "screenPageViews" : "sessions"}
            donut={k === "devices"}
          />
        ))}
      </div>
    </>
  );
}
function Console({ request, lock }) {
  const [tab, open] = useState(0),
    [dates, range] = useState(() => preset(30)),
    [tick, reload] = useState(0);
  const [report, save] = useState({}),
    [advice, write] = useState("");
  const key = dates.start + dates.end;
  const valid =
    dates.start &&
    dates.end &&
    dates.start <= dates.end &&
    dates.end <= day() &&
    Date.parse(dates.end) - Date.parse(dates.start) <= 365 * 86400000;
  useEffect(() => {
    if (!valid) return;
    let alive = true;
    async function load() {
      const [base, traffic] = await Promise.allSettled([
        request("overview", dates),
        [0, 2].includes(tab) ? request("traffic", dates) : null,
      ]);
      if (alive)
        save({
          key,
          base: base.value,
          error: base.reason && err(base.reason),
          traffic: traffic.value,
          message: traffic.reason && err(traffic.reason),
        });
    }
    load();
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, 120000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [dates, key, request, tick, valid, tab]);
  const { base: d, traffic: t } = report.key === key ? report : {};
  const a = d?.api || {};
  const rows = d
    ? [
        ["Platform overview", "UTC"],
        [dates.start, dates.end],
        ["Accounts", d.total],
        ["Active", d.active],
        ["Date", "Registrations", "Feature actions"],
        ...d.series.map((r) => [r.date, r.signups, r.actions]),
        ...d.features.map((r) => [r._id, r.count]),
        ["AI calls", a.calls || 0],
        ["GA4 users", t?.summary?.totalUsers],
      ]
    : [];
  return (
    <div className="shell7">
      <aside>
        <strong>
          <Flame color="#a997ff" /> Ignite AI
        </strong>
        <small>OWNER CONSOLE</small>
        {menu.map(([name, Icon], i) => (
          <button
            key={i}
            className={i === tab ? "on" : ""}
            onClick={() => open(i)}
          >
            <Icon size={17} />
            {name}
          </button>
        ))}
        <Link to="/workspace">
          Workspace <ArrowUpRight size={16} />
        </Link>
        <button onClick={lock}>Lock console</button>
      </aside>
      <main>
        <small>IGNITE AI &nbsp; / &nbsp; OPERATIONS</small>
        <h1>{tab ? menu[tab][0] : "Platform Overview"}</h1>
        <div className="filters">
          {[7, 30, 90].map((n) => (
            <button
              key={n}
              className={
                dates.start === day(n - 1) && dates.end === day() ? "on" : ""
              }
              onClick={() => range(preset(n))}
            >
              {n} days
            </button>
          ))}
          {["start", "end"].map((k) => (
            <input
              key={k}
              type="date"
              aria-label={k}
              value={dates[k]}
              min="2000-01-01"
              max={day()}
              onChange={(e) => range({ ...dates, [k]: e.target.value })}
            />
          ))}
          <button aria-label="Refresh" onClick={() => reload(tick + 1)}>
            <RefreshCw size={16} />
          </button>
        </div>
        <p>Platform dates in UTC · Refreshes every 2 minutes</p>
        {!valid ? (
          <p>Select up to 366 days.</p>
        ) : !d ? (
          <p role="status">
            {(report.key === key && report.error) || "Loading platform…"}
          </p>
        ) : (
          <>
            {tab === 0 && (
              <>
                <Stats
                  items={{
                    "GA4 visitors": t?.summary?.totalUsers,
                    "Accounts · all time": d.total,
                    "New signups": d.signups,
                    "Active accounts": d.active,
                  }}
                />
                <p>
                  {report.message} Previous period · {d.previous} signups ·{" "}
                  {d.now} accounts with recorded activity in the last 5 minutes
                </p>
                <div className="duo">
                  <Trend data={d.series} keys={["signups", "actions"]} />
                  <Bars title="Feature actions" rows={d.features} donut />
                </div>
                {t?.summary && (
                  <div className="duo">
                    <Trend
                      keys={["users", "sessions"]}
                      data={t.daily.map((r) => ({
                        date: r.label.replace(/(....)(..)(..)/, "$1-$2-$3"),
                        users: r.totalUsers,
                        sessions: r.sessions,
                      }))}
                    />
                    <Bars
                      title="Traffic sources"
                      rows={t.channels}
                      metric="sessions"
                      donut
                    />
                  </div>
                )}
                <Card title="Latest activity">
                  <Log rows={d.recent} />
                </Card>
                {["pdf", "csv"].map((x) => (
                  <button key={x} onClick={() => download(x, rows, "Platform")}>
                    Export {x.toUpperCase()}
                  </button>
                ))}
              </>
            )}
            {tab === 1 && <People key={key} request={request} dates={dates} />}
            {tab === 2 &&
              (t ? (
                <Traffic report={t} />
              ) : (
                <p>{report.message || "Loading traffic…"}</p>
              ))}
            {tab === 3 && (
              <>
                <Stats
                  items={{
                    "Groq requests": a.calls || 0,
                    "Input tokens": a.input || 0,
                    "Output tokens": a.output || 0,
                    "Est. USD":
                      a.calls && a.priced === a.calls
                        ? a.usd.toFixed(5)
                        : "Unpriced",
                  }}
                />
                <Stats
                  items={{
                    MongoDB: d.health.database ? "Connected" : "Offline",
                    "Uptime (min)": Math.floor(d.health.uptime / 60),
                    "Memory (MB)": d.health.memory,
                    "Server errors": a.errors || 0,
                  }}
                />
                <p>
                  {a.failed || 0} failed AI calls · {Math.round(a.ms || 0)} ms
                  mean recorded request time
                </p>
                <div className="duo">
                  <Bars title="Successful feature actions" rows={d.features} />
                  <Bars
                    title="Actions by UTC hour"
                    rows={d.hourly
                      .map((r) => ({ ...r, label: r._id + ":00" }))
                      .sort((a, b) => a._id - b._id)}
                  />
                </div>
              </>
            )}
            {tab === 4 && (
              <Card title="Owner actions & errors · latest 40">
                <Log rows={d.security} />
              </Card>
            )}
            {tab === 5 && (
              <Card title="Business experiments">
                <p>
                  Send aggregate counts only to Groq. Review suggestions before
                  acting.
                </p>
                <button
                  onClick={async () => {
                    write({ key, text: "Generating…" });
                    try {
                      write({
                        key,
                        text: (await request("insights", dates, "post")).advice,
                      });
                    } catch (e) {
                      write({ key, text: err(e) });
                    }
                  }}
                >
                  Generate insights
                </button>
                <p role="status">{advice.key === key && advice.text}</p>
              </Card>
            )}
            {tab === 6 && (
              <Card title="Payments · Not connected">
                <p>
                  Billing is disabled. Revenue and subscription metrics require
                  a payment provider.
                </p>
              </Card>
            )}
          </>
        )}
      </main>
    </div>
  );
}
