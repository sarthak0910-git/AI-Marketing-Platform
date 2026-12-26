import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/login";
import Signup from "./pages/signup";
import Dashboard from "./pages/Dashboard";
import api from "./services/api";
import { lazy, Suspense, useState, useEffect } from "react";
const Owner = lazy(() => import("./pages/Owner"));
function Home({ workspace = false }) {
  const [owner, setOwner] = useState(null);
  useEffect(() => {
    const c = new AbortController();
    api
      .get("/admin/access", { signal: c.signal })
      .then((r) => setOwner(r.data.owner))
      .catch(() => {
        if (!c.signal.aborted) setOwner(false);
      });
    return () => c.abort();
  }, []);
  if (owner === null) return <p>Opening Ignite AI…</p>;
  if (owner && !workspace) return <Navigate replace to="/admin" />;
  return <Dashboard owner={owner} />;
}
import ProtectedRoute from "./components/ProtectedRoute";

/**
 * App — routing only.
 *
 * Routes:
 *   /login   → Login page  (redirects to / if already authenticated)
 *   /signup  → Signup page (redirects to / if already authenticated)
 *   /        → Dashboard   (protected — redirects to /login if no token)
 */
function PublicRoute({ children }) {
  const token = localStorage.getItem("token");
  if (token) {
    return <Navigate to="/" replace />;
  }
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/workspace"
        element={
          <ProtectedRoute>
            <Home workspace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <Suspense fallback={<p>Opening console…</p>}>
              <Owner />
            </Suspense>
          </ProtectedRoute>
        }
      />
      <Route
        path="/login"
        element={
          <PublicRoute>
            <Login />
          </PublicRoute>
        }
      />
      <Route
        path="/signup"
        element={
          <PublicRoute>
            <Signup />
          </PublicRoute>
        }
      />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Home />
          </ProtectedRoute>
        }
      />
      {/* Catch-all → redirect to / */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
