const { JSDOM } = require("jsdom");
const { buildSync } = require("esbuild");
const assert = require("node:assert/strict");
const test = require("node:test");
const React = require("react");
const { act } = React;
const dom = new JSDOM('<div id="root"></div>', {
  url: "http://localhost/admin",
});
Object.assign(globalThis, {
  location: dom.window.location,
  window: dom.window,
  document: dom.window.document,
  localStorage: dom.window.localStorage,
  FormData: dom.window.FormData,
  IS_REACT_ACT_ENVIRONMENT: true,
  ResizeObserver: class {
    observe() {}
    disconnect() {}
    unobserve() {}
  },
});
const source = buildSync({
  stdin: {
    contents:
      'export {default as App} from "./src/App.jsx";export {default as api} from "./src/services/api.js"',
    resolveDir: process.cwd(),
  },
  write: false,
  bundle: true,
  define: { "import.meta.env": "{}" },
  jsx: "automatic",
  packages: "external",
  platform: "node",
  format: "cjs",
  loader: { ".css": "empty" },
}).outputFiles[0].text;
const bundle = { exports: {} };
new Function("require", "module", source)(require, bundle);
const { App, api } = bundle.exports;
const { MemoryRouter } = require("react-router-dom");
const { createRoot } = require("react-dom/client");
test("render owner console with simulated service responses", async (t) => {
  const el = dom.window.document.querySelector("#root");
  const root = createRoot(el);
  t.after(async () => {
    await act(async () => root.unmount());
    dom.window.close();
  });
  let isOwner = true;
  const paths = [];
  const rows = [{ _id: "seo", count: 3 }];
  api.defaults.adapter = async (config) => {
    const key = config.url.split("/").pop();
    paths.push(key);
    if (config.url.startsWith("/admin/"))
      assert.equal(config.headers["X-Owner-Ticket"], "qa");
    const data = {
      login: {
        token:
          "x." +
          btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 600 })) +
          ".z",
        ownerTicket: isOwner ? "qa" : undefined,
      },
      profile: { user: { name: "Test" } },
      "generate-content": { content: "Coffee campaign draft", saved: true },
      posts: { records: [] },
      "forgot-password": { message: "Check your inbox" },
      "reset-password": { message: "Password changed" },
      overview: {
        total: 2,
        active: 1,
        signups: 1,
        now: 1,
        previous: 0,
        series: [],
        features: rows,
        hourly: [],
        security: [],
        recent: [],
        health: { uptime: 180, memory: 84, database: true },
      },
      traffic: {
        summary: { totalUsers: 251 },
        daily: [],
        channels: [],
        pages: [],
        devices: [],
        cities: [],
        countries: [],
      },
      insights: { advice: "Test the signup form" },
      users: [],
    }[key];
    return { data, status: 200, headers: {}, config };
  };
  localStorage.setItem("token", "previous-session");
  await act(async () =>
    root.render(
      React.createElement(
        MemoryRouter,
        { initialEntries: ["/admin"] },
        React.createElement(App),
      ),
    ),
  );
  assert.match(el.textContent, /Welcome back/);
  assert.match(el.textContent, /Create Account/);
  assert.equal(paths.length, 0);
  await act(async () =>
    el
      .querySelector("form")
      .dispatchEvent(
        new dom.window.Event("submit", { bubbles: true, cancelable: true }),
      ),
  );
  assert.match(el.textContent, /Platform Overview/);
  assert.match(el.textContent, /251/);
  const click = async (name) =>
    act(async () =>
      [...el.querySelectorAll("button")]
        .find(
          (b) =>
            b.textContent.trim() === name ||
            b.getAttribute("aria-label") === name,
        )
        .click(),
    );
  async function refresh(key) {
    await act(async () => root.render(React.createElement(
      MemoryRouter, { key, initialEntries: ["/workspace"] }, React.createElement(App),
    )));
  }
  const storage = dom.window.sessionStorage;
  const ownerSession = storage.getItem("ignite.session");
  await refresh("owner-refresh");
  assert.match(el.textContent, /Platform Overview/);
  assert.equal(storage.getItem("ignite.session"), ownerSession);
  await click("7 days");
  assert.ok(paths.filter((k) => k === "overview").length >= 2);
  for (const [tab, label] of [
    ["People", "Registered accounts"],
    ["Web traffic", "Top channels"],
    ["Usage & health", "MongoDB"],
    ["Security", "Owner actions"],
    ["Billing", "Not connected"],
    ["AI insights", "Business experiments"],
    ["Generate insights", "Test the signup form"],
    ["Logout", "Welcome back"],
  ]) {
    await click(tab);
    assert.ok(el.textContent.includes(label), tab);
  }
  assert.equal(storage.getItem("ignite.session"), null);
  await refresh("logout-refresh");
  assert.match(el.textContent, /Welcome back/);
  const stale = JSON.parse(ownerSession);
  storage.setItem("ignite.session", JSON.stringify({ ...stale, until: Date.now() - 1 }));
  localStorage.setItem("token", "x.y.z");
  await refresh("expired-owner");
  assert.match(el.textContent, /Welcome back/);
  isOwner = false;
  paths.length = 0;
  await act(async () =>
    el
      .querySelector("form")
      .dispatchEvent(
        new dom.window.Event("submit", { bubbles: true, cancelable: true }),
      ),
  );
  await refresh("user-refresh");
  assert.match(el.textContent, /My Activity/);
  assert.match(el.textContent, /Website Analytics/);
  assert.doesNotMatch(el.textContent, /Platform Overview|Owner console/);
  assert.ok(!paths.includes("overview"));
  await click("AI Content");
  const topic = el.querySelector('main[data-feature="content"] input');
  const type = async (input, value) =>
    act(async () => {
      Object.getOwnPropertyDescriptor(
        Object.getPrototypeOf(input),
        "value",
      ).set.call(input, value);
      input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
    });
  await type(topic, "Coffee");
  await click("Generate");
  assert.match(el.textContent, /Coffee campaign draft/);
  await click("Social Media");
  await click("New Post");
  const post = el.querySelector('textarea[name="content"]');
  post.value = "Launch on Friday";
  const when = el.querySelector('input[name="time"]');
  when.value = "2030-05-01T15:15";
  await click("AI Content");
  assert.equal(el.querySelector("main:not([hidden]) input").value, "Coffee");
  assert.match(
    el.querySelector("main:not([hidden])").textContent,
    /Coffee campaign draft/,
  );
  await click("Social Media");
  assert.equal(
    el.querySelector('textarea[name="content"]').value,
    "Launch on Friday",
  );
  assert.equal(
    el.querySelector('input[name="time"]').value,
    "2030-05-01T15:15",
  );
  await click("Cancel");
  assert.equal(el.querySelector('textarea[name="content"]'), null);
  await click("AI Content");
  await click("Clear");
  assert.doesNotMatch(el.textContent, /Coffee campaign draft/);
  await click("Logout");
  await act(async () =>
    root.render(
      React.createElement(
        MemoryRouter,
        { key: "landing", initialEntries: ["/"] },
        React.createElement(App),
      ),
    ),
  );
  assert.match(el.textContent, /Welcome back/);
  await act(async () => el.querySelector('a[href="/forgot-password"]').click());
  assert.match(el.textContent, /Send reset link/);
  const submit = async () =>
    act(async () =>
      el
        .querySelector("form")
        .dispatchEvent(
          new dom.window.Event("submit", { bubbles: true, cancelable: true }),
        ),
    );
  await submit();
  assert.match(el.textContent, /Check your inbox/);
  dom.window.location.hash = "sample-reset-token";
  await act(async () =>
    root.render(
      React.createElement(
        MemoryRouter,
        { key: "recovery", initialEntries: ["/reset-password"] },
        React.createElement(App),
      ),
    ),
  );
  el.querySelector('[name="password"]').value = "example-secret";
  el.querySelector('[name="confirm"]').value = "example-secret";
  await submit();
  assert.match(el.textContent, /Password changed/);
  await act(async () => el.querySelector('a[href="/login"]').click());
  await act(async () => el.querySelector('a[href="/signup"]').click());
  assert.ok(el.querySelector("#signup-submit-btn"));
});
