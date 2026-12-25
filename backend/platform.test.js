const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const { once } = require("node:events");

test("production routes, session enforcement and account isolation", async t => {
  process.env.NODE_ENV = "production";
  process.env.JWT_SECRET = "local-test-only";
  const User = require("./models/User");
  const Record = require("./models/MarketingRecord");
  const ai = require("./services/aiService");
  const rows = [];
  t.mock.method(User, "exists", async ({ _id }) => _id !== "deleted");
  t.mock.method(ai, "generateAIContent", async () => "example");
  t.mock.method(Record, "create", async row => {
    await new Record(row).validate();
    rows.push(row);
    return { id: String(rows.length) };
  });
  t.mock.method(Record, "find", filter => ({
    sort() { return this; }, limit() { return this; }, select() { return this; },
    lean() { return rows.filter(r => r.owner === filter.owner && r.kind === filter.kind); },
  }));
  const server = require("./server").listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port;
  const id = "a".repeat(24);
  const token = (id, expiresIn = 60) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn });
  const request = (path, key, data) => fetch(url + path, {
    method: data ? "POST" : "GET",
    headers: { Authorization: key ? "Bearer " + key : "", "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  assert.equal((await request("/api/unknown")).status, 404);
  if (require("node:fs").existsSync("dist/index.html")) {
    const page = await request("/login");
    assert.equal(page.status, 200);
    assert.match(await page.text(), /id="root"/);
  }
  const generate = "/api/content/generate-content";
  for (const key of [null, "invalid", token(id, -1), token("deleted")]) {
    assert.equal((await request(generate, key, { prompt: "test" })).status, 401);
  }
  assert.equal(rows.length, 0);
  const result = await request(generate, token(id), { prompt: "test" });
  assert.equal((await result.json()).saved, true);
  assert.equal(rows[0].data.content, "example");
  for (const [kind, data] of Object.entries({
    campaigns: { name: "Launch" },
    workflows: { name: "Hello", trigger: "Signup", steps: 1, active: true, runs: 0, success: 0 },
    posts: { platform: "Users", content: "Hello", time: "Tomorrow", status: "scheduled" },
    seo: { analyzedUrl: "https://example.org", checks: [], issues: [] },
  })) {
    const path = "/api/records/" + kind;
    assert.equal((await request(path, token(id), data)).status, 201);
    assert.equal((await (await request(path, token(id))).json()).records.length, 1);
    assert.equal((await (await request(path, token("b".repeat(24)))).json()).records.length, 0);
  }
});

test("missing audits stay unknown and metrics use numeric values", async () => {
  const { parsePSI } = await import("../src/services/parsePSI.js");
  const report = parsePSI({ lighthouseResult: { audits: {
    hreflang: { score: 1 }, "meta-description": { score: 0 },
    "largest-contentful-paint": { numericValue: 2400, displayValue: "2,4 s" },
  } } });
  assert.equal(report.good.lcp, true);
  assert.equal(report.critical, 1);
  assert.equal(report.seoScore, null);
  assert.equal(report.checks.find(c => c.label === "Open Graph tags").pass, null);
  assert.equal(report.checks.find(c => c.label === "Core Web Vitals").pass, null);
});
