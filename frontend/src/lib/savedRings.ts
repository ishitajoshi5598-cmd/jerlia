import { useSyncExternalStore } from "react";

const STORAGE_KEY = "jerlia_saved_rings";
const MAX_SAVED = 50;
const NONE: string[] = [];
const listeners = new Set<() => void>();
let cache: { raw: string | null; slugs: string[] } = { raw: null, slugs: NONE };

/** Ring slugs from storage, newest first; anything unexpected is dropped. */
export function parseSavedRings(raw: string | null): string[] {
  try {
    const parsed: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(parsed)) return NONE;
    const slugs = parsed.filter(
      (slug): slug is string => typeof slug === "string" && /^[a-z0-9-]{1,200}$/.test(slug),
    );
    return [...new Set(slugs)].slice(0, MAX_SAVED);
  } catch {
    return NONE;
  }
}

export function toggleSlug(slugs: string[], slug: string): string[] {
  return slugs.includes(slug)
    ? slugs.filter((saved) => saved !== slug)
    : [slug, ...slugs].slice(0, MAX_SAVED);
}

function readSaved(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw !== cache.raw) cache = { raw, slugs: parseSavedRings(raw) };
  } catch {
    // Storage can be unavailable in private browsers; keep this visit's list.
  }
  return cache.slugs;
}

function notify() {
  listeners.forEach((listener) => listener());
}

function handleStorage(event: StorageEvent) {
  if (event.key === STORAGE_KEY || event.key === null) notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", handleStorage);
  };
}

export function toggleSavedRing(slug: string) {
  const slugs = toggleSlug(readSaved(), slug);
  const raw = JSON.stringify(slugs);
  try {
    window.localStorage.setItem(STORAGE_KEY, raw);
    cache = { raw, slugs };
  } catch {
    cache = { raw: cache.raw, slugs };
  }
  notify();
}

export function useSavedRings(): string[] {
  return useSyncExternalStore(subscribe, readSaved, () => NONE);
}
