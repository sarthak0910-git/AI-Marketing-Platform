const id = "G-B34S66P56N";
const origin = "https://ignite-ai-marketing.onrender.com";
const preference = "ignite.analyticsConsent.v1";

export function choice() {
  try { return localStorage.getItem(preference); }
  catch { return null; }
}

export function applyChoice(value) {
  if (window.location.origin !== origin) return;
  const allowed = value === "allow";
  window["ga-disable-" + id] = !allowed;
  if (!allowed || document.getElementById("ignite-ga4")) return;

  window.dataLayer ||= [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag("consent", "default", {
    analytics_storage: "granted", ad_storage: "denied",
    ad_user_data: "denied", ad_personalization: "denied"
  });
  gtag("js", new Date());
  gtag("config", id, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    page_location: origin + window.location.pathname,
    page_referrer: document.referrer ? new URL(document.referrer).origin : ""
  });
  const script = document.createElement("script");
  script.id = "ignite-ga4";
  script.async = true;
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
  document.head.appendChild(script);
}

export function saveChoice(value) {
  try { localStorage.setItem(preference, value); }
  catch { /* Use this page's choice when storage is blocked. */ }
  applyChoice(value);
}
