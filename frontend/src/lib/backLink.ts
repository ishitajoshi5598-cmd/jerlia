/**
 * Where the Back link goes when there is no previous page in this site's
 * history (a direct arrival or a fresh tab).
 */
export function fallbackBackPath(pathname: string): string {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";
  if (path.startsWith("/rings/")) return "/rings";
  if (path === "/cart" || path === "/checkout") return "/rings";
  // Home, rings listing, shapes, policies, about, contact, size guide and
  // order confirmation all fall back to the home page.
  return "/";
}

export type BackDestination =
  | { type: "history" }
  | { type: "link"; to: string };

/**
 * Uses browser history when the visitor has navigated within the site in this
 * tab; otherwise falls back to the sensible parent for the page.
 */
export function resolveBackDestination(
  pathname: string,
  historyIndex: number | null | undefined
): BackDestination {
  if (typeof historyIndex === "number" && historyIndex > 0) {
    return { type: "history" };
  }
  return { type: "link", to: fallbackBackPath(pathname) };
}
