import { normalizeTarget, fetchPSI } from "./pageSpeed.js";
import { parsePSI } from "./parsePSI.js";
import { buildReport, statusText } from "./seoReport.js";

export function targets(inputs) {
  if (!inputs[0].trim() || !inputs.slice(1).some(v => v.trim()))
    throw new Error("Enter your website and at least one competitor.");
  const urls = inputs.filter(v => v.trim()).map(input => {
    const url = new URL(normalizeTarget(input));
    url.hash = "";
    return url.href;
  });
  if (new Set(urls).size !== urls.length) throw new Error("Use distinct page URLs.");
  return urls;
}

const finalURL = r => r?.lighthouseResult?.finalDisplayedUrl || r?.lighthouseResult?.finalUrl || r?.id;
const normalized = url => new URL(url).href.split("#")[0];
const stop = new Set("and are for the with your from our this into you how why what more get start now all about that can learn still starts just throughout let use provides more than".split(" "));
function terms(headings) {
  return new Set((headings.join(" ").toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [])
    .filter(word => !stop.has(word) && !/^\d+$/.test(word)));
}

export function measuredSite(url, index, page, mobile, desktop, errors = []) {
  const final = finalURL(mobile) || page?.finalUrl || finalURL(desktop);
  if (!final) throw new Error(errors.join(" ") || "No verified data returned.");
  if (page && normalized(page.finalUrl) !== normalized(final)) {
    page = null;
    errors.push("HTML redirected to a different page.");
  }
  if (desktop && normalized(finalURL(desktop)) !== normalized(final)) {
    desktop = null;
    errors.push("Desktop redirected to a different page.");
  }
  const base = parsePSI(mobile || { id: final, lighthouseResult: {} }, desktop);
  const report = buildReport(base, page, url);
  const label = index ? "Competitor " + index : "Your page";
  const metrics = {
    "SEO score": base.seoScore, "Mobile performance": base.perfScore,
    "Desktop performance": base.desktopPerf, Accessibility: base.a11yScore,
    "Best practices": base.bpScore, "Mobile LCP": base.lcp, "Mobile CLS": base.cls,
    "Word count (approx.)": page?.words, "H1 count": page?.headings[0],
    "H2 count": page?.headings[1], "Internal links": page?.internal,
    "External links": page?.external, "Images missing alt": page?.missingAlt,
    "HTTP redirects": page?.redirects,
    ...Object.fromEntries(report.checks.map(c => [c.label, statusText(c.pass)])),
    "Page title": page ? page.title || "Missing" : null,
    "Meta description": page ? page.description || "Missing" : null,
  };
  return { label, url, final, name: new URL(final).hostname, metrics,
    seoScore: base.seoScore, topics: page?.topics, errors,
    flags: report.issues.map(issue => issue.title) };
}

export function compare(sites, failures = []) {
  const own = sites[0];
  const unique = new Set(sites.map(s => normalized(s.final)));
  if (unique.size !== sites.length) throw new Error("Two URLs lead to the same page. Choose different competitors.");
  const rivals = sites.slice(1).map(site => {
    const strengths = [], weaknesses = [];
    for (const [name, value] of Object.entries(site.metrics)) {
      const ours = own.metrics[name];
      if (["SEO score","Mobile performance","Desktop performance","Accessibility","Best practices"].includes(name)
          && Number.isFinite(value) && Number.isFinite(ours) && value !== ours) {
        (value > ours ? strengths : weaknesses).push(name + " " + value + " vs " + ours);
      } else if (value === "Passed" && ours === "Not met") strengths.push(name);
      else if (value === "Not met" && ours === "Passed") weaknesses.push(name);
    }
    const ours = terms(own.topics || []);
    const gaps = own.topics?.length && site.topics?.length
      ? [...terms(site.topics)].filter(term => !ours.has(term)).slice(0,10) : null;
    const evidence = gaps?.length ? site.topics.find(h => terms([h]).has(gaps[0])) : null;
    return { ...site, strengths, weaknesses, gaps, evidence };
  });
  return { createdAt: new Date().toISOString(), sites: [own,...rivals], failures };
}

export function strategyInput(sites) {
  const [own, ...others] = sites;
  return { pages: [
    JSON.stringify({ label: own.label, issuesToFix: own.flags, scores: [own.seoScore, own.metrics["Mobile performance"], own.metrics["Desktop performance"]] }),
    ...others.map(site => JSON.stringify({
      label: site.label,
      competitorAdvantages: site.strengths,
      ourAdvantages: site.weaknesses,
      possibleTopics: site.gaps,
    }).slice(0,2000)),
  ] };
}

export async function runComparison(urls, api, key, signal, progress) {
  const sites = [], failures = [];
  for (const [i,url] of urls.entries()) {
    signal.throwIfAborted();
    progress("Checking page " + (i+1) + " of " + urls.length);
    const errors = [];
    const speed = mode => fetchPSI(url, mode, key, AbortSignal.any([signal, AbortSignal.timeout(115000)]))
      .catch(err => { errors.push(mode + " audit unavailable. " + err.message); return null; });
    const [page,mobile,desktop] = await Promise.all([
      api.post("/seo/page", { url }, { signal, timeout: 21000 }).then(r => r.data)
        .catch(() => { errors.push("Source HTML unavailable."); return null; }),
      speed("mobile"), speed("desktop"),
    ]);
    signal.throwIfAborted();
    try {
      sites.push(measuredSite(url, i, page, mobile, desktop, errors));
    } catch (err) {
      if (!i) throw err;
      failures.push(url + " — " + err.message);
    }
  }
  if (sites.length < 2) throw new Error(failures.join(" "));
  const result = compare(sites, failures);
  progress("Preparing AI strategy");
  const answer = await api.post("/seo/strategy", strategyInput(result.sites), { signal, timeout: 35000 }).catch(() => null);
  signal.throwIfAborted();
  result.strategy = answer?.data?.strategy;
  return result;
}

export function insights(site) {
  return [
    ["Strengths", site.strengths.join(" · ") || "No advantage measured in comparable checks."],
    ["Weaknesses", site.weaknesses.join(" · ") || "No disadvantage measured in comparable checks."],
    ["Heading terms to review", site.gaps?.join(", ") || (site.gaps ? "No unique terms found." : "Insufficient source headings.")],
    ...(site.evidence ? [["Example heading",site.evidence]] : []),
  ];
}
