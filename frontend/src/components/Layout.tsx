import { useEffect } from "react";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { BackLink } from "./BackLink";
import { useLocation } from "react-router";
import { API_BASE } from "../lib/apiBase";
import { useDemoMode } from "../lib/siteIndexable";

// One visit ping per path per page load (React StrictMode runs effects twice).
let lastVisitPing: { path: string; at: number } | null = null;

function sendVisitPing(path: string) {
  const now = Date.now();
  if (lastVisitPing && lastVisitPing.path === path && now - lastVisitPing.at < 2000) return;
  lastVisitPing = { path, at: now };
  fetch(`${API_BASE}/api/visit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path }),
    keepalive: true,
  }).catch(() => {
    // Counting is best-effort and never blocks the page.
  });
}

export function Layout({
  children,
  hideBackLink = false,
}: {
  children: React.ReactNode;
  hideBackLink?: boolean;
}) {
  const { pathname } = useLocation();
  const demoMode = useDemoMode();
  // Anonymous visit ping: path only, no query string, no cookies.
  useEffect(() => {
    sendVisitPing(pathname);
  }, [pathname]);
  // Fade content in on client-side route changes only. The first page after a
  // full load stays instantly visible so its LCP element is not delayed.
  return (
    <div className="storefront flex min-h-screen flex-col bg-paper text-midnight">
      {demoMode ? (
        <div className="bg-midnight text-paper">
          <p className="container-page py-2 text-center text-xs font-medium tracking-[0.06em]">
            Demo site. Products are not for sale and no orders will be fulfilled. Images
            are illustrative.
          </p>
        </div>
      ) : null}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[60] focus:border focus:border-blue focus:bg-paper focus:px-4 focus:py-3 focus:text-midnight"
      >
        Skip to content
      </a>
      <Header />
      <div id="main-content" className="flex-1 scroll-mt-20" tabIndex={-1}>
        <div key={pathname}>
          {pathname !== "/" && !hideBackLink ? (
            <div className="container-page pt-3 md:pt-4">
              <BackLink />
            </div>
          ) : null}
          {children}
        </div>
      </div>
      <Footer />
    </div>
  );
}
