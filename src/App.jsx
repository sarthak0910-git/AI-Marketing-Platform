import { restoreSession, saveSession } from "./services/session";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import Login from "./pages/login";
import Signup from "./pages/signup";
import Dashboard from "./pages/Dashboard";
import ProtectedRoute from "./components/ProtectedRoute";

function Workspace({ session }) {
  const [expired, expire] = useState(false);
  useEffect(() => {
    if (!session?.ticket) return;
    const timer = setTimeout(
      () => expire(true),
      Math.max(0, session.until - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [session]);
  if (!session || expired || session.token !== localStorage.getItem("token"))
    return <Navigate replace to="/login" />;
  return (
    <ProtectedRoute>
      <Dashboard ticket={session.ticket} />
    </ProtectedRoute>
  );
}
export default function App() {
  const { search } = useLocation();
  const [session, setSession] = useState(restoreSession);
  function handleLogin(next) {
    saveSession(next);
    setSession(next);
  }
  const callback = ["linked", "failed"].includes(
    new URLSearchParams(search).get("ga4"),
  );
  return (
    <Routes>
      <Route path="/login" element={<Login onLogin={handleLogin} />} />
      <Route path="/forgot-password" element={<Login key="forgot" recovery="forgot"/>}/>
<Route path="/reset-password" element={<Login key="reset" recovery="reset"/>}/>
<Route path="/signup" element={<Signup />} />
      <Route path="/workspace" element={<Workspace session={session} />} />
      <Route
        path="/"
        element={
          <Navigate replace to={callback ? (session && session.token === localStorage.getItem("token") ? "/workspace" : "/login") + search : "/login"} />
        }
      />
      <Route path="*" element={<Navigate replace to="/login" />} />
    </Routes>
  );
}
