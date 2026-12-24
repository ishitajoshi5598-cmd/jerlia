import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "@fontsource/castoro/latin-400.css";
import "@fontsource-variable/hanken-grotesk/wght.css";
import App from "./App";
import { ScrollToTop } from "./components/ScrollToTop";
import { loadSiteIndexable } from "./lib/siteIndexable";
import "./index.css";

void loadSiteIndexable();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ScrollToTop />
      <App />
    </BrowserRouter>
  </StrictMode>
);
