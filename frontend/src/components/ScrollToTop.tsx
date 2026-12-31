import { useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router";

/**
 * Resets the window scroll position on client-side navigations so a new page
 * always opens at the top. Back/forward (POP) navigations are left alone so the
 * browser can restore its saved position, and #anchor links scroll to their
 * target instead of the top.
 */
export function ScrollToTop() {
  const { key, pathname, search, hash, state } = useLocation();
  const navigationType = useNavigationType();

  useLayoutEffect(() => {
    if (navigationType === "POP") return;
    if ((state as { background?: unknown } | null)?.background) return;

    if (hash) {
      const id = decodeURIComponent(hash.slice(1));
      const target = id ? document.getElementById(id) : null;
      if (target) {
        target.scrollIntoView({ behavior: "instant", block: "start" });
        return;
      }
    }

    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [key, pathname, search, hash, navigationType, state]);

  return null;
}
