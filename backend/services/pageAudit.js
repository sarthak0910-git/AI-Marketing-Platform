const dns = require("node:dns").promises;
const http = require("node:http");
const https = require("node:https");
const ip = require("ipaddr.js");
const cheerio = require("cheerio");

function publicURL(value) {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.port || url.username ||
      url.password || !url.hostname.includes(".") || url.href.length > 4096 ||
      (ip.isValid(url.hostname) && ip.parse(url.hostname).range() !== "unicast")) {
    throw new Error("Unsupported address");
  }
  url.hash = "";
  return url;
}

// Resolve each redirect separately and connect only to the vetted public IPv4.
async function readPage(value, signal, method = "GET", hops = 0, origin) {
  const url = publicURL(value);
  if (hops > 4 || (origin && url.origin !== origin)) throw new Error("Redirect limit");
  const { address } = await dns.lookup(url.hostname, { family: 4 });
  if (ip.parse(address).range() !== "unicast") throw new Error("Non-public address");
  const client = url.protocol === "https:" ? https : http;
  const res = await new Promise((resolve, reject) => {
    client.request(url, {
      method, signal, family: 4, agent: false,
      lookup: (_, options, cb) => cb(null, address, 4),
      headers: { "User-Agent": "IgniteAI-PageAudit/1.0", "Accept-Encoding": "identity" },
    }, resolve).on("error", reject).end();
  });
  const { headers, statusCode: status } = res;
  if ([301,302,303,307,308].includes(status) && headers.location) {
    res.destroy();
    return readPage(new URL(headers.location, url), signal, method, hops + 1, origin);
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of res) {
    bytes += chunk.length;
    if (bytes > 2500000) throw new Error("Page too large");
    chunks.push(chunk);
  }
  return { url, status, headers, hops, body: Buffer.concat(chunks) };
}

function extractPage({ body, url, status, headers, hops }) {
  const $ = cheerio.loadBuffer(body);
  const clean = text => text.replace(/\s+/g, " ").trim();
  const title = clean($("title").first().text());
  if (/^\/(sorry|captcha)\b/i.test(url.pathname) || /^(just a moment|access denied|verify you are human|attention required)/i.test(title))
    throw new Error("Verification page");
  const meta = selector => clean($(selector).first().attr("content") || "");
  const description = meta('meta[name="description" i]');
  const robots = $('meta[name="robots" i],meta[name="googlebot" i]').toArray()
    .map(el => $(el).attr("content")).concat(headers["x-robots-tag"]).join(" ");
  const base = URL.parse($("base[href]").attr("href") || "", url) || url;
  const canonical = $('link[rel~="canonical" i]').attr("href");
  const canonicalURL = canonical && URL.parse(canonical, base);
  const schema = $('script[type="application/ld+json"]').toArray().some(el => {
    try { const item = JSON.parse($(el).text()); return !!(item?.["@type"] || item?.["@graph"] || item?.[0]?.["@type"]); }
    catch { return false; }
  }) || !!$("[itemscope][itemtype],[typeof]").length;
  $("script,style,noscript,template,[hidden]").remove();
  const links = new Set();
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href").trim();
    if (!href || href.startsWith("#")) return;
    const link = URL.parse(href, base);
    if (!link || !/^https?:$/.test(link.protocol) || link.username || link.password) return;
    link.hash = "";
    links.add(link.href);
  });
  const internal = [...links].filter(link => new URL(link).origin === url.origin);
  const headingText = nodes => nodes.slice(0,40).toArray()
    .map(el => clean($(el).text()).slice(0,120)).filter(Boolean);
  const missing = $("img:not([alt])");
  return {
    title: title.slice(0,500), titleLength: title.length,
    description: description.slice(0,800), descriptionLength: description.length,
    topics: $("main h1,main h2,main h3,article h1,article h2,article h3").length
      ? headingText($("main h1,main h2,main h3,article h1,article h2,article h3"))
      : headingText($("h1,h2,h3")),
    headings: [1,2,3,4,5,6].map(n => $("h"+n).length),
    h1: clean($("h1").first().text()).slice(0,300),
    words: $("body").find("*").addBack().contents().toArray()
      .reduce((n, node) => n + (node.type === "text" ? node.data.match(/\S+/gu)?.length || 0 : 0), 0),
    images: $("img").length, missingAlt: missing.length,
    altExamples: missing.slice(0,3).toArray().map(el => ($(el).attr("src") || "").split("?")[0].slice(0,100)),
    internal: internal.length, external: links.size - internal.length,
    sample: internal.filter(link => link !== url.href && !new URL(link).search && link.length < 300).slice(0,5),
    canonical: canonicalURL && /^https?:$/.test(canonicalURL.protocol) ? canonicalURL.href.slice(0,500) : "",
    viewport: /width\s*=\s*device-width/i.test(meta('meta[name="viewport" i]')),
    schema, openGraph: ["title","description","image"].every(k => !!meta('meta[property="og:'+k+'"]')),
    noindex: /\b(noindex|none)\b/i.test(robots),
    status, redirects: hops, finalUrl: url.href,
  };
}

async function auditPage(value) {
  const signal = AbortSignal.timeout(16000);
  const page = await readPage(value, signal);
  if (page.status !== 200 || !/html/i.test(page.headers["content-type"])) throw new Error("HTML unavailable");
  const result = extractPage(page);
  const { origin } = page.url;
  const probe = (path, method = "GET") => readPage(new URL(path, origin),
    AbortSignal.any([signal, AbortSignal.timeout(4500)]), method, 0, origin).catch(() => null);
  const [robots, sitemap, ...links] = await Promise.all([
    probe("/robots.txt"), probe("/sitemap.xml"), ...result.sample.map(link => probe(link, "HEAD")),
  ]);
  const check = (res, pattern) => !res ? null : [404,410].includes(res.status) ? false :
    res.status === 200 ? pattern.test(res.body.toString()) : null;
  result.robots = check(robots, /^\s*user-agent\s*:/im);
  result.sitemap = check(sitemap, /<(urlset|sitemapindex)\b/i);
  result.checked = links.filter(r => r && (r.status < 300 || [404,410].includes(r.status))).length;
  result.broken = result.sample.filter((_, i) => [404,410].includes(links[i]?.status));
  delete result.sample;
  return result;
}

module.exports = { auditPage, extractPage, publicURL };
