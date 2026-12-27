const key = "ignite.session";

export function saveSession(session) {
  const { token, ticket, until } = session;
  localStorage.setItem("token", token);
  // Bind this tab to the current signed JWT without storing a second full JWT.
  window.sessionStorage.setItem(key, JSON.stringify({
    signature: token.split(".")[2], ticket, until,
  }));
}

export function restoreSession() {
  const token = localStorage.getItem("token");
  if (!token) return null;
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(key));
    if (!saved?.signature || saved.signature !== token.split(".")[2]) return null;
    if (saved.ticket && (!Number.isFinite(saved.until) || saved.until <= Date.now())) return null;
    return { token, ticket: saved.ticket, until: saved.until };
  } catch {
    return null;
  }
}

export function clearSession() {
  localStorage.removeItem("token");
  window.sessionStorage.removeItem(key);
}
