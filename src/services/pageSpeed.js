export function normalizeTarget(input) {
  const raw = input.trim();
  const invalid = new Error("BAD_URL: Enter a public website address, such as https://example.com.");
  if (/\s|\\/.test(raw) || /^(?!https?:)\w+:\/\//i.test(raw) || /^https?:($|[^/]|\/[^/]|\/\/\/)/i.test(raw)) throw invalid;
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
  } catch {
    throw invalid;
  }
  const host = url.hostname;
  if (url.username || url.password || !/^https?:$/.test(url.protocol) ||
      (!host.startsWith("[") && (!host.includes(".") ||
        host.split(".").some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))))) throw invalid;
  return url.href;
}

export function validateResult(body, status) {
  const run = body?.lighthouseResult;
  const failure = body?.error || run?.runtimeError;
  const reason = [failure?.code, failure?.message].join(" ");
  if (status === 429 || /quota|rateLimitExceeded/i.test(reason))
    throw new Error("RATE_LIMITED: PageSpeed request limit reached. Try again later.");
  if (/DNS_FAILURE|ERR_NAME_NOT_RESOLVED|could not resolve/i.test(reason))
    throw new Error("DNS: PageSpeed could not resolve this domain. Check the spelling or retry later.");
  const destinations = [run?.finalDisplayedUrl, run?.finalUrl, body?.id].filter(Boolean);
  for (const address of destinations) {
    const url = new URL(normalizeTarget(address));
    if (/^\/(sorry|captcha|cdn-cgi\/challenge-platform)(\/|$)/i.test(url.pathname))
      throw new Error("BLOCKED: PageSpeed reached a verification page. Try another public URL or retry later.");
  }
  if (status === 403) throw new Error("PageSpeed denied this request. Check API key permissions.");
  if (status >= 400 || failure || !destinations.length || run?.audits?.["http-status-code"]?.score === 0 ||
      !Number.isFinite(run?.categories?.seo?.score) || !Number.isFinite(run?.categories?.performance?.score))
    throw new Error("PageSpeed could not complete the audit. Check that the page is publicly accessible and retry.");
  return body;
}

export async function fetchPSI(url, strategy, key, signal) {
  const endpoint = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
  endpoint.searchParams.set("url", url);
  endpoint.searchParams.set("strategy", strategy);
  for (const category of ["performance", "accessibility", "best-practices", "seo"])
    endpoint.searchParams.append("category", category);
  if (key) endpoint.searchParams.set("key", key);
  const response = await fetch(endpoint, { signal });
  return validateResult(await response.json().catch(() => null), response.status);
}
