const dns = require("node:dns").promises;
const http = require("node:http");
const https = require("node:https");
const ip = require("ipaddr.js");
const { parse } = require("parse5");
const { decodeBuffer } = require("encoding-sniffer");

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
  const root = parse(decodeBuffer(body));
  const clean = text => text.replace(/\s+/g, " ").trim();
  const all = [], visible = [], primary = [];
  let words = 0;
  // Walk iteratively so deeply nested pages do not exhaust the JS call stack.
  const stack = [{ node: root }];
  while (stack.length) {
    const { node, hidden, inBody, inMain } = stack.pop();
    const tag = node.tagName;
    const attrs = Object.fromEntries((node.attrs || []).map(a => [a.name, a.value]));
    const skip = hidden || Object.hasOwn(attrs, "hidden") ||
      ["script", "style", "noscript", "template"].includes(tag);
    if (tag) {
      const item = { tag, attrs, node };
      all.push(item);
      if (!skip) {
        visible.push(item);
        if (inMain && /^h[1-3]$/.test(tag)) primary.push(item);
      }
    } else if (node.nodeName === "#text" && inBody && !skip) {
      words += node.value.match(/\S+/gu)?.length || 0;
    }
    for (let i = (node.childNodes?.length || 0) - 1; i >= 0; i--) {
      stack.push({ node: node.childNodes[i], hidden: skip, inBody: inBody || tag === "body",
        inMain: inMain || tag === "main" || tag === "article" });
    }
  }
  const textOf = item => {
    const pending = item ? [item.node] : [];
    const parts = [];
    while (pending.length) {
      const n = pending.pop();
      if (n.nodeName === "#text") parts.push(n.value);
      if (n !== item.node && (["style","script","template","noscript"].includes(n.tagName) ||
          n.attrs?.some(a => a.name === "hidden"))) continue;
      for (let i = (n.childNodes?.length || 0)-1; i >= 0; i--) pending.push(n.childNodes[i]);
    }
    return parts.join("");
  };
  const title = clean(textOf(all.find(e => e.tag === "title")));
  if (/^\/(sorry|captcha)\b/i.test(url.pathname) || /^(just a moment|access denied|verify you are human|attention required)/i.test(title))
    throw new Error("Verification page");
  const metas = all.filter(e => e.tag === "meta").map(e => e.attrs);
  const meta = (name, field = "name") => clean(metas.find(a => a[field]?.toLowerCase() === name)?.content || "");
  const description = meta("description");
  const robots = metas.filter(a => /^(robots|googlebot)$/i.test(a.name))
    .map(a => a.content).concat(headers["x-robots-tag"]).join(" ");
  const base = URL.parse(all.find(e => e.tag === "base" && e.attrs.href !== undefined)?.attrs.href || "", url) || url;
  const canonical = all.find(e => e.tag === "link" && /(?:^|\s)canonical(?:\s|$)/i.test(e.attrs.rel))?.attrs.href;
  const canonicalURL = canonical && URL.parse(canonical, base);
  const schema = all.some(({ tag, attrs, node }) => {
    if (attrs.typeof !== undefined || (attrs.itemscope !== undefined && attrs.itemtype !== undefined)) return true;
    if (tag !== "script" || attrs.type !== "application/ld+json") return false;
    try {
      const item = JSON.parse(textOf({node}));
      return !!(item?.["@type"] || item?.["@graph"] || item?.[0]?.["@type"]);
    } catch { return false; }
  });
  const links = new Set();
  for (const {tag, attrs} of visible) {
    if (tag !== "a") continue;
    const href = attrs.href?.trim();
    if (!href || href.startsWith("#")) continue;
    const link = URL.parse(href, base);
    if (!link || !/^https?:$/.test(link.protocol) || link.username || link.password) continue;
    link.hash = "";
    links.add(link.href);
  }
  const internal = [...links].filter(link => new URL(link).origin === url.origin);
  const headings = visible.filter(e => /^h[1-6]$/.test(e.tag));
  const topics = primary.length ? primary : headings.filter(e => /^h[1-3]$/.test(e.tag));
  const images = visible.filter(e => e.tag === "img");
  const missing = images.filter(e => e.attrs.alt === undefined);
  return {
    title: title.slice(0,500), titleLength: title.length,
    description: description.slice(0,800), descriptionLength: description.length,
    topics: topics.slice(0,40).map(e => clean(textOf(e)).slice(0,120)).filter(Boolean),
    headings: [1,2,3,4,5,6].map(n => headings.filter(e => e.tag === "h"+n).length),
    h1: clean(textOf(headings.find(e => e.tag === "h1"))).slice(0,300),
    words, images: images.length, missingAlt: missing.length,
    altExamples: missing.slice(0,3).map(e => (e.attrs.src || "").split("?")[0].slice(0,100)),
    internal: internal.length, external: links.size - internal.length,
    sample: internal.filter(link => link !== url.href && !new URL(link).search && link.length < 300).slice(0,5),
    canonical: canonicalURL && /^https?:$/.test(canonicalURL.protocol) ? canonicalURL.href.slice(0,500) : "",
    viewport: /width\s*=\s*device-width/i.test(meta("viewport")),
    schema, openGraph: ["title","description","image"].every(k => !!meta("og:"+k, "property")),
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
