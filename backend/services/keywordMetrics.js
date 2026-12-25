const normalize = value => value.trim().toLowerCase().replace(/\s+/g, " ");
const names = "JANUARY FEBRUARY MARCH APRIL MAY JUNE JULY AUGUST SEPTEMBER OCTOBER NOVEMBER DECEMBER".split(" ");

function keywordMetrics(results, currency) {
  const metrics = new Map();
  for (const item of results || []) {
    const m = item.keywordMetrics;
    if (!m) continue;
    const months = (m.monthlySearchVolumes || [])
      .filter(r => r.monthlySearches != null)
      .map(r => ({ month: r.year + "-" + String(names.indexOf(r.month)+1).padStart(2,"0"), value: Number(r.monthlySearches) }))
      .sort((a,b) => a.month.localeCompare(b.month));
    for (const keyword of [item.text,...(item.closeVariants || [])]) {
      metrics.set(normalize(keyword), {
        volume: m.avgMonthlySearches == null ? null : Number(m.avgMonthlySearches),
        cpc: m.averageCpcMicros == null ? null : Number(m.averageCpcMicros)/1e6,
        currency, months, source: "Google Ads",
      });
    }
  }
  return metrics;
}

async function googleAds(keywords, env = process.env) {
  const { GOOGLE_ADS_CUSTOMER_ID: id, GOOGLE_ADS_DEVELOPER_TOKEN: token,
    GOOGLE_ADS_ACCESS_TOKEN: access, GOOGLE_ADS_LOGIN_CUSTOMER_ID: manager } = env;
  if (!id || !token || !access) return null;
  if (!/^\d{10}$/.test(id)) throw new Error("Invalid customer ID");
  const root = "https://googleads.googleapis.com/v26/customers/" + id;
  const headers = { Authorization: "Bearer " + access, "developer-token": token, "Content-Type":"application/json" };
  if (manager) headers["login-customer-id"] = manager;
  async function request(path, payload) {
    const res = await fetch(root+path, { method:"POST", headers, signal: AbortSignal.timeout(12000), body: JSON.stringify(payload) });
    if (!res.ok) throw new Error("Google Ads unavailable");
    return res.json();
  }
  const [account, historical] = await Promise.all([
    request("/googleAds:search", { query: "SELECT customer.currency_code FROM customer LIMIT 1" }),
    request(":generateKeywordHistoricalMetrics", { keywords, keywordPlanNetwork:"GOOGLE_SEARCH", historicalMetricsOptions:{ includeAverageCpc:true } }),
  ]);
  return keywordMetrics(historical.results, account.results?.[0]?.customer?.currencyCode || "");
}
module.exports = { googleAds, keywordMetrics, normalize };
