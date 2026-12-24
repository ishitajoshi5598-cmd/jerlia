import { useEffect } from "react";
import { useSiteIndexable } from "./siteIndexable";
import { absoluteUrl, robotsMetaContent } from "./seo";

export const DEFAULT_DESCRIPTION =
  "Rings made to order in gold, platinum and silver with diamonds and coloured stones. Made in India, shipped insured to the USA.";

export type DocumentTitleOptions = {
  description?: string;
  /** Force noindex (cart, checkout, track, order confirmation, admin, 404). */
  noindex?: boolean;
  canonicalPath?: string;
  /** og:image source; defaults to the site image bundled in index.html. */
  image?: string;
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

// Captured once so pages without their own image can restore the site default.
const DEFAULT_OG_IMAGE =
  typeof document === "undefined"
    ? ""
    : document.head.querySelector<HTMLMetaElement>('meta[property="og:image"]')?.content ?? "";

export function useDocumentTitle(title: string, options: DocumentTitleOptions = {}) {
  const { description, noindex = false, canonicalPath, image } = options;
  const siteIndexable = useSiteIndexable();

  useEffect(() => {
    document.title = title;
    const metaDescription = truncate(description || DEFAULT_DESCRIPTION);
    ensureMeta("name", "description").setAttribute("content", metaDescription);
    ensureMeta("property", "og:title").setAttribute("content", title);
    ensureMeta("property", "og:description").setAttribute("content", metaDescription);
    ensureMeta("name", "twitter:card").setAttribute("content", "summary_large_image");
    ensureMeta("name", "twitter:title").setAttribute("content", title);
    ensureMeta("name", "twitter:description").setAttribute("content", metaDescription);
    const robots = robotsMetaContent(noindex, siteIndexable);
    if (robots) ensureMeta("name", "robots").setAttribute("content", robots);
    else document.head.querySelector('meta[name="robots"]')?.remove();

    const ogImage = image || DEFAULT_OG_IMAGE;
    if (ogImage) {
      ensureMeta("property", "og:image").setAttribute(
        "content",
        absoluteUrl(ogImage, window.location.origin)
      );
    }

    const existingCanonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (canonicalPath) {
      const canonical = existingCanonical ?? document.createElement("link");
      canonical.rel = "canonical";
      canonical.href = `${window.location.origin}${canonicalPath}`;
      if (!existingCanonical) document.head.appendChild(canonical);
    } else if (existingCanonical) {
      existingCanonical.remove();
    }
  }, [title, description, noindex, canonicalPath, image, siteIndexable]);
}
