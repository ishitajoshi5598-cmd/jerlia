import { API_BASE } from "./apiBase";

export type CustomPageLink = { slug: string; title: string };

export type CustomPageData = CustomPageLink & {
  description: string | null;
  content: string;
  updatedAt: string;
};

/** The page, or null when it does not exist or is hidden. */
export async function fetchCustomPage(slug: string): Promise<CustomPageData | null> {
  const res = await fetch(`${API_BASE}/api/pages/${encodeURIComponent(slug)}`);
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error("Unable to load this page.");
  return ((await res.json()) as { page: CustomPageData }).page;
}

let footerPages: Promise<CustomPageLink[]> | null = null;

/** Footer links, asked for once per visit. A failure shows no extra links. */
export function fetchFooterPages(): Promise<CustomPageLink[]> {
  footerPages ??= fetch(`${API_BASE}/api/pages`)
    .then(async (res) => (res.ok ? ((await res.json()) as { pages: CustomPageLink[] }).pages : []))
    .catch(() => {
      footerPages = null;
      return [];
    });
  return footerPages;
}

/** Call after pages change in the admin, so the footer asks again. */
export function forgetFooterPages(): void {
  footerPages = null;
}
