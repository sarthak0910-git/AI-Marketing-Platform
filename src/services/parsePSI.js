/**
 * Parse raw PSI JSON into a flat object the UI can consume directly.
 */
export function parsePSI(mobile, desktop) {
  const lhr = mobile.lighthouseResult;
  const cats = lhr?.categories ?? {};
  const audits = lhr?.audits ?? {};

  const round = (v) => Number.isFinite(v) ? Math.round(v * 100) : null;

  // ── Core scores ──────────────────────────────────────────────────────────
  const seoScore        = round(cats?.seo?.score);
  const perfScore       = round(cats?.performance?.score);
  const a11yScore       = round(cats?.accessibility?.score);
  const bpScore         = round(cats?.["best-practices"]?.score);
  const desktopPerf     = round(desktop?.lighthouseResult?.categories?.performance?.score);

  // ── Core Web Vitals ──────────────────────────────────────────────────────
  const lcp  = audits?.["largest-contentful-paint"]?.displayValue  ?? "—";
  const tbt  = audits?.["total-blocking-time"]?.displayValue        ?? "—";
  const cls  = audits?.["cumulative-layout-shift"]?.displayValue    ?? "—";
  const fcp  = audits?.["first-contentful-paint"]?.displayValue     ?? "—";
  const ttfb = audits?.["server-response-time"]?.displayValue       ?? "—";
  const si   = audits?.["speed-index"]?.displayValue                ?? "—";

  // ── Technical checks ─────────────────────────────────────────────────────
  const passed = id => Number.isFinite(audits[id]?.score) ? audits[id].score === 1 : null;
  const isHTTPS = lhr?.finalDisplayedUrl || lhr?.finalUrl || mobile.id;
  const isMobileFr = passed("viewport");
  const hasRobots = passed("robots-txt");
  const hasSitemap = passed("sitemap-xml");
  const hasCanonical = passed("canonical");
  const hasOG = passed("open-graph");
  const hasStructured = passed("structured-data");
  const metrics = mobile.loadingExperience?.metrics;
  const vitals = ["LARGEST_CONTENTFUL_PAINT_MS", "INTERACTION_TO_NEXT_PAINT", "CUMULATIVE_LAYOUT_SHIFT_SCORE"]
    .map(key => metrics?.[key]?.category);
  const cwvPass = vitals.every(v => ["FAST", "AVERAGE", "SLOW"].includes(v))
    ? vitals.every(v => v === "FAST") : null;
  const within = (key, limit) => {
    const value = audits[key]?.numericValue;
    return Number.isFinite(value) ? value <= limit : null;
  };
  const good = {
    lcp: within("largest-contentful-paint", 2500),
    tbt: within("total-blocking-time", 200),
    cls: within("cumulative-layout-shift", 0.1),
    fcp: within("first-contentful-paint", 1800),
    ttfb: within("server-response-time", 800),
    si: within("speed-index", 3400),
  };

  // ── On-page issues ───────────────────────────────────────────────────────
  const issues = [];

  // Missing title
  if (passed("document-title") === false) {
    issues.push({ type: "critical", title: "Page title issue", detail: audits?.["document-title"]?.description ?? "No title tag detected." });
  }

  // Missing meta description
  if (passed("meta-description") === false) {
    issues.push({ type: "critical", title: "Missing meta description", detail: audits?.["meta-description"]?.description ?? "No meta description found." });
  }

  // Canonical
  if (passed("canonical") === false) {
    issues.push({ type: "warning", title: "Canonical tag issue", detail: audits?.["canonical"]?.explanation ?? "Canonical tag missing or misconfigured." });
  }

  // Images without alt
  const imgAlt = audits?.["image-alt"];
  if (passed("image-alt") === false) {
    const count = imgAlt?.details?.items?.length ?? 0;
    issues.push({ type: "warning", title: "Images without alt text", detail: count > 0 ? `${count} image(s) missing alt attributes.` : "Some images are missing alt attributes." });
  }

  // Slow LCP
  if (good.lcp === false) {
    issues.push({ type: "warning", title: "Slow page speed (LCP)", detail: `LCP is ${lcp}. Target: < 2.5s.` });
  }

  // Robots.txt
  if (passed("robots-txt") === false) {
    issues.push({ type: "warning", title: "Robots.txt issue", detail: audits?.["robots-txt"]?.explanation ?? "Robots.txt not found or has errors." });
  }

  // Sitemap — PSI doesn't directly audit sitemap; flag as info
  issues.push({ type: "info", title: "XML Sitemap", detail: "Verify your sitemap is submitted in Google Search Console." });

  // Open Graph (heuristic — PSI doesn't audit OG directly)
  issues.push({ type: "info", title: "Open Graph / Social Tags", detail: "Manually verify og:title, og:description and og:image are set." });

  // Crawl issues from link-text audit
  const linkText = audits?.["link-text"];
  if (passed("link-text") === false) {
    const count = linkText?.details?.items?.length ?? 0;
    issues.push({ type: "info", title: "Links with poor anchor text", detail: `${count} link(s) use generic anchor text.` });
  }

  // ── Counts for Issues Summary card ───────────────────────────────────────
  const critical = issues.filter(i => i.type === "critical").length;
  const warnings = issues.filter(i => i.type === "warning").length;
  const info     = issues.filter(i => i.type === "info").length;

  // ── Technical checks list (mirrors the original 8-item grid) ─────────────
  const checks = [
    { label: "HTTPS enabled",    pass: isHTTPS ? isHTTPS.startsWith("https:") : null      },
    { label: "Mobile viewport",  pass: isMobileFr   },
    { label: "XML Sitemap",      pass: hasSitemap   },
    { label: "Robots.txt",       pass: hasRobots    },
    { label: "Structured data",  pass: hasStructured},
    { label: "Core Web Vitals",  pass: cwvPass      },
    { label: "Canonical tags",   pass: hasCanonical },
    { label: "Open Graph tags",  pass: hasOG        },
  ];

  return {
    seoScore, perfScore, a11yScore, bpScore, desktopPerf,
    good, lcp, tbt, cls, fcp, ttfb, si,
    checks, issues, critical, warnings, info,
    analyzedUrl: isHTTPS,
  };
}
