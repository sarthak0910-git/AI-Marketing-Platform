const fixes = {
  "Page title issue": ["A missing title makes the page harder to identify in search.", "Add a unique, descriptive title in the head and verify the rendered browser tab."],
  "Missing meta description": ["Search engines may select an unrelated snippet.", "Write a short page-specific summary in meta name=description. Verify it in the page source."],
  "Canonical tag issue": ["Duplicate URLs can split indexing signals.", "Check that the canonical link points to the preferred live URL and is consistent with redirects."],
  "Images without alt text": ["Screen readers may miss the purpose of meaningful images.", "Describe meaningful images in alt attributes. Use an empty alt attribute for decorative images."],
  "Slow page speed (LCP)": ["Visitors wait to see the main content.", "Find the LCP element in DevTools. Prioritize its resource, optimize large images if relevant and retest on mobile."],
  "Robots.txt issue": ["Crawlers may misinterpret access rules.", "Review the Lighthouse robots.txt errors and verify that the public file contains valid directives."],
  "Links with poor anchor text": ["Generic labels obscure the destination.", "Replace vague labels like 'click here' with a short description of the linked page."],
};

export function buildReport(base, page, requestedUrl) {
  const issues = base.issues.map(issue => {
    const [impact, solution] = fixes[issue.title] || ["Review this audit.", "Check the affected page and run the audit again."];
    return { ...issue, impact, solution };
  });
  const checks = base.checks.map(c => ({ ...c }));
  const add = (type, title, detail, impact, solution) => {
    if (!issues.some(i => i.title === title)) issues.push({ type, title, detail, impact, solution });
  };
  if (base.good.tbt === false) add("warning","High blocking time",base.tbt + " in the mobile test. Target 200 ms or less.",
    "Long tasks can delay user input.","Profile long tasks, defer nonessential scripts and split heavy work. Retest TBT.");
  if (base.good.cls === false) add("warning","Layout shifts",base.cls + " in the mobile test. Target 0.1 or less.",
    "Unexpected movement can cause accidental clicks.","Reserve space for images, embeds and banners. Retest layout stability.");
  const rows = [];
  if (page) {
    const p = page;
    rows.push(
      ["Page title (" + p.titleLength + " chars)", p.title || "Missing"],
      ["Meta description (" + p.descriptionLength + " chars)", p.description || "Missing"],
      ["First H1", p.h1 || "Missing"],
      ["Heading counts", p.headings.map((n,i) => "H" + (i+1) + " " + n).join("   /   ")],
      ["Approx. word count", p.words],
      ["Images", p.images + " total, " + p.missingAlt + " missing alt attributes"],
      ["Unique links", p.internal + " internal, " + p.external + " external"],
      ["Internal link sample", p.checked + " verified (up to 5), " + p.broken.length + " returned 404 or 410"],
      ["Canonical URL", p.canonical || "Missing or invalid"],
      ["HTTP response", p.status + " / " + p.redirects + " redirects"],
      ["Final HTML URL", p.finalUrl],
    );
    const update = (label, name, pass) => {
      const check = checks.find(c => c.label === label);
      if (check) Object.assign(check, { label: name, pass });
    };
    update("Mobile viewport","Device-width viewport",p.viewport);
    update("XML Sitemap","/sitemap.xml",p.sitemap);
    update("Robots.txt","Robots directives",p.robots);
    update("Structured data","Schema markup found",p.schema);
    update("Canonical tags","Canonical URL found",!!p.canonical);
    update("Open Graph tags","OG title, text & image",p.openGraph);
    checks.push({ label: "No noindex directive", pass: !p.noindex }, { label: "HTTP 200", pass: p.status === 200 });
    if (!p.title) add("critical","Page title issue","No title in the source HTML.",...fixes["Page title issue"]);
    if (!p.description) add("warning","Missing meta description","No description in the source HTML.",...fixes["Missing meta description"]);
    if (p.missingAlt) add("warning","Images without alt text",p.missingAlt + " missing alt attributes.",...fixes["Images without alt text"]);
    if (p.missingAlt) issues.find(i => i.title === "Images without alt text").detail += " HTML examples: " + p.altExamples.filter(Boolean).join(", ");
    if (!p.h1) add("warning","Missing HTML H1","No non-empty first H1 in the source.","The page topic may be unclear.","Use a descriptive main heading and check the rendered heading hierarchy.");
    if (p.noindex) add("critical","Noindex directive","Detected in HTML or response headers.","Search engines may exclude this URL.","If this page should appear in search, remove noindex from meta tags and response headers, then verify the live URL.");
    if (!p.viewport) add("warning","Check mobile viewport","Device-width was not found.","The layout may not fit phones.","Set the viewport width to device-width and verify at several screen sizes.");
    if (!p.canonical) add("info","Canonical tag issue","No valid canonical link in HTML.",...fixes["Canonical tag issue"]);
    if (!p.openGraph) add("info","Incomplete Open Graph tags","Title, description or image missing.","Shared links may have incomplete previews.","Add og:title, og:description and og:image tags. Test a shared link preview.");
    if (p.broken.length) add("warning","Broken internal links",p.broken.join(", "),"Visitors may reach unavailable pages.","Open each URL, update or remove the broken link and retest.");
    if (p.sitemap === false) add("info","Check sitemap location","No sitemap confirmed at /sitemap.xml.","A sitemap elsewhere may still be valid.","Look for a Sitemap directive in robots.txt and verify that the referenced file is accessible.");
    if (p.robots === false) add("info","Review crawler directives","No rules confirmed at /robots.txt.","Without rules crawlers may access any public path.","Confirm this is intended. Add a robots.txt file only if you need crawl directives.");
  }
  const count = type => issues.filter(i => i.type === type).length;
  return { ...base, requestedUrl, createdAt: new Date().toISOString(), rows, checks, issues,
    critical: count("critical"), warnings: count("warning"), info: count("info") };
}

export function adviceInput(report) {
  return {
    scores: [report.seoScore, report.perfScore, report.desktopPerf],
    findings: report.issues.map(i => i.type + " - " + i.title),
  };
}

export const statusText = pass => pass == null ? "Not tested" : pass ? "Passed" : "Not met";
