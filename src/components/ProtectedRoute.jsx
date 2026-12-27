import { clearSession } from "../services/session";
import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import api from "../services/api";

export default function ProtectedRoute({ children }) {
  const token = localStorage.getItem("token");
  const [verified, setVerified] = useState(null);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    let timer;
    async function validate() {
      try {
        const { data } = await api.get("/auth/profile", {
          signal: controller.signal, timeout: 10000,
        });
        if (controller.signal.aborted) return;
        if (!data.user) throw new Error("Profile unavailable");
        setVerified(token);
        const payload = token.split(".")[1].replaceAll("-", "+").replaceAll("_", "/");
        const { exp } = JSON.parse(atob(payload));
        timer = setTimeout(() => {
          if (localStorage.getItem("token") === token) {
            clearSession();
            window.location.replace("/login");
          }
        }, exp * 1000 - Date.now());
      } catch {
        if (!controller.signal.aborted) setVerified(false);
      }
    }
    function syncSession(event) {
      if (event.key === "token" || event.key === null) window.location.reload();
    }
    window.addEventListener("storage", syncSession);
    validate();
    return () => {
      window.removeEventListener("storage", syncSession);
      controller.abort();
      clearTimeout(timer);
    };
  }, [token]);

  if (!token) return <Navigate to="/login" replace />;
  if (verified === false) return <button onClick={() => window.location.reload()}>Retry session check</button>;
  return verified === token ? children : null;
}
