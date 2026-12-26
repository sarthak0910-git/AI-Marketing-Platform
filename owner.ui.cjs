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
      'export {default as Owner} from "./src/pages/Owner.jsx";export {default as api} from "./src/services/api.js"',
    resolveDir: process.cwd(),
  },
  write: false,
  bundle: true,
  jsx: "automatic",
  packages: "external",
  platform: "node",
  format: "cjs",
  loader: { ".css": "empty" },
}).outputFiles[0].text;
const bundle = { exports: {} };
new Function("require", "module", source)(require, bundle);
const { Owner, api } = bundle.exports;
const { MemoryRouter } = require("react-router-dom");
const { createRoot } = require("react-dom/client");
test("render owner console with simulated service responses", async (t) => {
  const el = dom.window.document.querySelector("#root");
  const root = createRoot(el);
  t.after(async () => {
    await act(async () => root.unmount());
    dom.window.close();
  });
  const paths = [];
  const rows = [{ _id: "seo", count: 3 }];
  api.defaults.adapter = async (config) => {
    const key = config.url.split("/").pop();
    paths.push(key);
    if (!["access", "unlock"].includes(key))
      assert.equal(config.headers["X-Owner-Ticket"], "qa");
    const data = {
      access: { owner: true },
      unlock: { ticket: "qa" },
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
  await act(async () =>
    root.render(
      React.createElement(MemoryRouter, null, React.createElement(Owner)),
    ),
  );
  assert.match(el.textContent, /Unlock your console/);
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
        .find((b) => b.textContent.trim() === name)
        .click(),
    );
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
    ["Lock console", "Unlock your console"],
  ]) {
    await click(tab);
    assert.ok(el.textContent.includes(label), tab);
  }
});
