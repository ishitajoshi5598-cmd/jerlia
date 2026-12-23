import { useEffect, useState } from "react";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { BackLink } from "./BackLink";
import { useLocation } from "react-router";
import { shouldFadeOnMount } from "../lib/pageTransition";
import { API_BASE } from "../lib/apiBase";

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
  // Anonymous visit ping: path only, no query string, no cookies.
  useEffect(() => {
    sendVisitPing(pathname);
  }, [pathname]);
  // Fade content in on client-side route changes only. The first page after a
  // full load stays instantly visible so its LCP element is not delayed.
  // Captured once per mount so later data renders do not start the fade.
  const [fade] = useState(() => shouldFadeOnMount());
  return (
    <div className="storefront min-h-screen flex flex-col bg-linen text-olive">
      <div className="bg-olive-deep text-lime">
        <p className="container-page py-2 text-center text-[11px] font-semibold tracking-[0.06em]">
          Demo site. Products are not for sale and no orders will be fulfilled. Images
          are illustrative.
        </p>
      </div>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[60] focus:border focus:border-brass focus:bg-linen focus:px-4 focus:py-3 focus:text-olive"
      >
        Skip to content
      </a>
      <Header />
      <div id="main-content" className="flex-1 scroll-mt-20" tabIndex={-1}>
        <div key={pathname} className={fade ? "page-enter" : ""}>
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
