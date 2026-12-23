import { useSyncExternalStore } from "react";
import { API_BASE } from "./apiBase";
import { parseSiteIndexable } from "./seo";

let siteIndexable = false;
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

/**
 * Loads the SITE_INDEXABLE flag once from the public settings endpoint.
 * Defaults to false (demo mode: noindex) until the API says otherwise.
 */
export function loadSiteIndexable(): Promise<void> {
  if (loaded) return Promise.resolve();
  if (!pending) {
    pending = fetch(`${API_BASE}/api/settings`)
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        const value = parseSiteIndexable(body);
        if (value !== null) siteIndexable = value;
      })
      .catch(() => {
        // Keep the demo default (noindex) when the API cannot be reached.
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

/** Test seam: forget the cached flag. */
export function resetSiteIndexable(): void {
  siteIndexable = false;
  loaded = false;
  pending = null;
}
