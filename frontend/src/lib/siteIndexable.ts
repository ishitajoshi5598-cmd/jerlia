import { useSyncExternalStore } from "react";
import { API_BASE } from "./apiBase";
import { parseDemoMode, parseSiteIndexable } from "./seo";

let siteIndexable: boolean | null = null;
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

/** null until the API has answered. */
export function getSiteIndexable(): boolean | null {
  return siteIndexable;
}

export function getDemoMode(): boolean {
  return demoMode;
}

/**
 * Loads the public storefront flags (SITE_INDEXABLE and DEMO_MODE) once from
 * the public settings endpoint. Until the API answers, SITE_INDEXABLE is
 * unknown (no robots tag on public pages) and there is no demo bar.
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
        // Keep the defaults (unknown, no demo bar) when the API cannot be reached.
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
export function useSiteIndexable(): boolean | null {
  return useSyncExternalStore(subscribe, getSiteIndexable, getSiteIndexable);
}

/** The DEMO_MODE flag, re-rendering when it has loaded. */
export function useDemoMode(): boolean {
  return useSyncExternalStore(subscribe, getDemoMode, getDemoMode);
}

/** Test seam: forget the cached flags. */
export function resetSiteIndexable(): void {
  siteIndexable = null;
  demoMode = false;
  loaded = false;
  pending = null;
}
