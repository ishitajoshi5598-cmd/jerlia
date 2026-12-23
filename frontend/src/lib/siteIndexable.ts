import { useSyncExternalStore } from "react";
import { API_BASE } from "./apiBase";
import { parseDemoMode, parseSiteIndexable } from "./seo";

let siteIndexable = false;
let demoMode = false;
let loaded = false;
let pending: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSiteIndexable(): boolean {
  return siteIndexable;
}

export function getDemoMode(): boolean {
  return demoMode;
}

/**
 * Loads the public storefront flags (SITE_INDEXABLE and DEMO_MODE) once from
 * the public settings endpoint. Both default to false until the API answers:
 * no search indexing and no demo bar.
 */
export function loadSiteIndexable(): Promise<void> {
  if (loaded) return Promise.resolve();
  if (!pending) {
    pending = fetch(`${API_BASE}/api/settings`)
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        const indexable = parseSiteIndexable(body);
        if (indexable !== null) siteIndexable = indexable;
        const demo = parseDemoMode(body);
        if (demo !== null) demoMode = demo;
      })
      .catch(() => {
        // Keep the defaults (noindex, no demo bar) when the API cannot be reached.
      })
      .finally(() => {
        loaded = true;
        pending = null;
        emitChange();
      });
  }
  return pending;
}

/** The SITE_INDEXABLE flag, re-rendering when it has loaded. */
export function useSiteIndexable(): boolean {
  return useSyncExternalStore(subscribe, getSiteIndexable, getSiteIndexable);
}

/** The DEMO_MODE flag, re-rendering when it has loaded. */
export function useDemoMode(): boolean {
  return useSyncExternalStore(subscribe, getDemoMode, getDemoMode);
}

/** Test seam: forget the cached flags. */
export function resetSiteIndexable(): void {
  siteIndexable = false;
  demoMode = false;
  loaded = false;
  pending = null;
}
