const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const OTP = require("otpauth");
const { once } = require("node:events");
const crypto = require("node:crypto");
test("isolated owner integration", async (t) => {
  process.env.JWT_SECRET = crypto.randomBytes(32).toString("hex");
  process.env.NODE_ENV = "production";
  process.env.OWNER_TOTP_SECRET = new OTP.Secret({ size: 20 }).base32;
  process.env.OWNER_USER_ID = "";
  process.env.PLATFORM_GA4_PROPERTY = "properties/123";
  const db =
    await require("mongodb-memory-server-core").MongoMemoryServer.create();
  t.after(async () => {
    await require("./services/telemetry").flush();
    await mongoose.disconnect();
    await db.stop();
  });
  await mongoose.connect(db.getUri(), { dbName: "isolated_owner_test" });
  const app = require("./server");
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const call = async (
    path,
    token,
    body,
    ticket,
    method = body ? "POST" : "GET",
  ) => {
    const response = await fetch(
      "http://127.0.0.1:" + server.address().port + "/api/" + path,
      {
        method,
        headers: {
          Authorization: token ? "Bearer " + token : "",
          "Content-Type": "application/json",
          "X-Owner-Ticket": ticket || "",
        },
        body: method === "GET" ? undefined : JSON.stringify(body),
      },
    );
    const text = await response.text();
    return {
      status: response.status,
      data:
        text.startsWith("{") || text.startsWith("[") ? JSON.parse(text) : text,
    };
  };
  const password = crypto.randomUUID();
  const register = async (name) =>
    (
      await call("auth/register", null, {
        name,
        email: name + "@example.test",
        password,
        role: "owner",
      })
    ).data;
  const a = await register("alpha"),
    b = await register("beta");
  const today = new Date().toISOString().slice(0, 10);
  const query = "?start=" + today + "&end=" + today;
  const home = "admin/overview" + query;
  const id = a.user.id;
  process.env.OWNER_USER_ID = id;
  const token = (
    await call("auth/login", null, { email: a.user.email, password })
  ).data.token;
  let ticket;
  await t.test("login and default denial", async () => {
    assert.ok(token);
    assert.equal((await call(home)).status, 401);
    assert.equal((await call("admin/access", token)).data.owner, true);
    assert.equal((await call("admin/access", b.token)).data.owner, false);
    assert.equal((await call(home, b.token)).status, 403);
    assert.equal((await call(home, token)).status, 403);
  });
  await t.test("password, MFA, replay and session binding", async () => {
    const code = new OTP.TOTP({
      secret: process.env.OWNER_TOTP_SECRET,
    }).generate();
    const unlock = (p, c) =>
      call("admin/unlock", token, { password: p, code: c });
    assert.equal((await unlock("wrong", code)).status, 403);
    assert.equal((await unlock(password, "bad")).status, 403);
    ticket = (await unlock(password, code)).data.ticket;
    assert.ok(ticket);
    const another = (
      await call("auth/login", null, { email: a.user.email, password })
    ).data.token;
    assert.notEqual(another, token);
    assert.equal((await call(home, another, null, ticket)).status, 403);
    assert.equal((await unlock(password, code)).status, 403);
    assert.equal((await call(home, b.token, null, ticket)).status, 403);
    assert.equal((await call(home, token, null, ticket + "x")).status, 403);
  });
  const get = (path) => call(path, token, undefined, ticket);
  await t.test("user search, action logging and suspension", async () => {
    const results = await get("admin/users?q=beta");
    assert.equal(results.data.length, 1);
    assert.equal(results.data[0].password, undefined);
    const status = (id, suspended) =>
      call("admin/users/" + id, token, { suspended }, ticket, "PATCH");
    assert.equal((await status(id, true)).status, 400);
    assert.equal((await status(b.user.id, true)).status, 200);
    assert.equal((await call("auth/profile", b.token)).status, 401);
    assert.equal((await status(b.user.id, false)).status, 200);
    assert.equal((await call("auth/profile", b.token)).status, 200);
    const log = await get("admin/users/" + b.user.id + query);
    assert.ok(log.data.some((row) => row.action.includes("register")));
  });
  await t.test("usage, dates and account details", async () => {
    const { Event } = require("./services/telemetry");
    await Event.create({
      actor: id,
      feature: "seo",
      action: "POST seo/page",
      status: 200,
      calls: 1,
      input: 52,
      output: 61,
      usd: 0.03,
    });
    const { status, data } = await get(home);
    assert.equal(status, 200);
    assert.equal(data.total, 2);
    assert.equal(data.signups, 2);
    assert.equal(data.series[0].actions, 1);
    assert.equal(data.api.input, 52);
    assert.equal(data.features[0]._id, "seo");
    assert.ok(data.security.some((e) => e.action === "Suspend"));
    assert.equal(JSON.stringify(data).includes(password), false);
    assert.equal((await get("admin/overview?start=invalid")).status, 400);
  });
  await t.test(
    "reject customer GA4 and only use pinned owner link",
    async () => {
      const Link = mongoose.model("AnalyticsLink");
      await Link.create({ _id: b.user.id, property: "properties/123" });
      assert.equal((await get("admin/traffic" + query)).status, 409);
      await Link.create({ _id: id, property: "properties/123" });
      t.mock.method(require("./routes/ga4"), "loadReport", async (link) => ({
        ok: link._id === id,
      }));
      assert.equal((await get("admin/traffic" + query)).data.ok, true);
    },
  );
  await t.test("business AI receives aggregates only", async () => {
    t.mock.method(
      require("./services/aiService"),
      "generateAIContent",
      async (p) => {
        assert.ok(!p.includes(id) && !p.includes("@") && !p.includes("alpha"));
        assert.equal(JSON.parse(p).signups, 2);
        return "Experiment";
      },
    );
    assert.equal(
      (
        await call(
          "admin/insights",
          token,
          { start: today, end: today },
          ticket,
        )
      ).data.advice,
      "Experiment",
    );
  });
});
