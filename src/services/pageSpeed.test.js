import test from "node:test";
import assert from "node:assert/strict";
import { normalizeTarget, validateResult } from "./pageSpeed.js";
import { parsePSI } from "./parsePSI.js";

test("validate website addresses before sending requests", () => {
  assert.equal(normalizeTarget(" example.com "), "https://example.com/");
  for (const input of ["not a domain", "ftp://example.org", "https://", "https://a:b@example.org", "bad..com"]) {
    assert.throws(() => normalizeTarget(input), /BAD_URL/);
  }
});

test("distinguish DNS, quota, verification redirects and failed audits", () => {
  assert.throws(() => validateResult({ error: { message: "DNS_FAILURE" } }, 400), /DNS:/);
  assert.throws(() => validateResult(null, 429), /RATE_LIMITED/);
  assert.throws(() => validateResult({ lighthouseResult: { runtimeError: { code: "DNS_FAILURE" } } }, 200), /DNS:/);
  assert.throws(() => validateResult({}, 200), /complete/);
  const result = {
    id: "https://www.google.com/",
    lighthouseResult: {
      finalDisplayedUrl: "https://www.google.com/sorry/index?continue=test",
      categories: { seo: { score: 0.73 }, performance: { score: 0.99 } },
    },
  };
  assert.throws(() => validateResult(result, 200), /BLOCKED/);
  result.lighthouseResult.finalDisplayedUrl = "https://example.com/";
  const report = parsePSI(validateResult(result, 200), result);
  assert.equal(report.seoScore, 73);
  assert.deepEqual(report.issues, []);
});

test("compare real metrics only, ignore unavailable results and reject duplicate destinations", async () => {
  const { targets, measuredSite, compare, strategyInput } = await import("./comparison.js");
  const { comparisonPdf } = await import("./comparePdf.js");
  assert.throws(() => targets(["example.com","https://example.com/#section"]));
  const urls = targets(["one.example","two.example","three.example","four.example"]);
  const sites = urls.map((url,i) => measuredSite(url,i,null,i === 3 ? null : {
    id: url, lighthouseResult: { categories: { seo: {score: 0.9-i/10} } },
  },{id:url,lighthouseResult:{categories:{performance:{score:0.45}}}}));
  sites[0].topics = ["Cloud tools"];
  sites[1].topics = ["Cloud storage"];
  const r = compare(sites);
  assert.equal(r.sites[3].seoScore,null);
  assert.deepEqual(r.sites[1].gaps,["storage"]);
  assert.ok(r.sites[1].weaknesses.includes("SEO score 80 vs 90"));
  assert.equal(r.sites[3].weaknesses.length,0);
  assert.equal(strategyInput(r.sites).pages.length,4);
  assert.throws(()=>compare([sites[0],sites[0]]));
  assert.ok(comparisonPdf(r).getNumberOfPages() >= 2);
});
