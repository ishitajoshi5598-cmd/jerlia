import { useEffect } from "react";

export const DEFAULT_DESCRIPTION =
  "Jerlia crafts fine rings in precious metals and thoughtful stones — designed to be worn, loved, and kept.";

export type DocumentTitleOptions = {
  description?: string;
  noindex?: boolean;
  canonicalPath?: string;
};

function ensureMeta(attribute: "name" | "property", key: string): HTMLMetaElement {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attribute, key);
    document.head.appendChild(el);
  }
  return el;
}

function truncate(text: string, max = 160): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  return normalized.length <= max ? normalized : `${normalized.slice(0, max - 1).trimEnd()}…`;
}

export function useDocumentTitle(title: string, options: DocumentTitleOptions = {}) {
  const { description, noindex = false, canonicalPath } = options;

  useEffect(() => {
    document.title = title;
    const metaDescription = truncate(description || DEFAULT_DESCRIPTION);
    ensureMeta("name", "description").setAttribute("content", metaDescription);
    ensureMeta("property", "og:title").setAttribute("content", title);
    ensureMeta("property", "og:description").setAttribute("content", metaDescription);
    ensureMeta("name", "twitter:title").setAttribute("content", title);
    ensureMeta("name", "twitter:description").setAttribute("content", metaDescription);
    ensureMeta("name", "robots").setAttribute("content", noindex ? "noindex, nofollow" : "index, follow");

    const existingCanonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonicalPath) {
      const canonical = existingCanonical ?? document.createElement("link");
      canonical.rel = "canonical";
      canonical.href = `${window.location.origin}${canonicalPath}`;
      if (!existingCanonical) document.head.appendChild(canonical);
    } else if (existingCanonical) {
      existingCanonical.remove();
    }
  }, [title, description, noindex, canonicalPath]);
}
