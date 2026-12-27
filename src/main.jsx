import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import "./index.css";
import AnalyticsConsent from "./components/AnalyticsConsent";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <App />
      {import.meta.env.PROD && !["/forgot-password","/reset-password"].includes(window.location.pathname) && import.meta.env.VITE_ENABLE_GA4 === "true" &&
        window.location.origin === "https://ignite-ai-marketing.onrender.com" && <AnalyticsConsent />}
    </BrowserRouter>
  </StrictMode>
);