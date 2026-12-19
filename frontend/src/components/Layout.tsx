import { useState } from "react";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { BackLink } from "./BackLink";
import { useLocation } from "react-router";
import { shouldFadeOnMount } from "../lib/pageTransition";

export function Layout({
  children,
  hideBackLink = false,
}: {
  children: React.ReactNode;
  hideBackLink?: boolean;
}) {
  const { pathname } = useLocation();
  // Fade content in on client-side route changes only. The first page after a
  // full load stays instantly visible so its LCP element is not delayed.
  // Captured once per mount so later data renders do not start the fade.
  const [fade] = useState(() => shouldFadeOnMount());
  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[60] focus:border focus:border-ink-900 focus:bg-paper focus:px-4 focus:py-3 focus:text-ink-900"
      >
        Skip to content
      </a>
      <Header />
      <div id="main-content" className="flex-1">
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
