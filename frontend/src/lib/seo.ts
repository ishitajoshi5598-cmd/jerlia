/**
 * Pure SEO helpers: robots meta content, absolute URLs and JSON-LD builders.
 * Pages set their metadata through useDocumentTitle and render JSON-LD with
 * the JsonLd component.
 */

/**
 * Robots tag for a page, or null for no tag. siteIndexable is null until the
 * settings have loaded: a public page must not say noindex on a guess, or one
 * failed request could drop it from Google.
 */
export function robotsMetaContent(noindex: boolean, siteIndexable: boolean | null): string | null {
  if (noindex) return "noindex, nofollow";
  if (siteIndexable === null) return null;
  return siteIndexable ? "index, follow" : "noindex, nofollow";
}

/** Turns a site-relative path into an absolute URL (og:image needs one). */
export function absoluteUrl(value: string, origin: string): string {
  if (/^https?:\/\//i.test(value)) return value;
  const base = origin.replace(/\/+$/, "");
  return `${base}${value.startsWith("/") ? value : `/${value}`}`;
}

/** Reads the SITE_INDEXABLE flag from the public settings payload. */
export function parseSiteIndexable(body: unknown): boolean | null {
  const value = (body as { settings?: { siteIndexable?: unknown } } | null)?.settings?.siteIndexable;
  return typeof value === "boolean" ? value : null;
}

/** Reads the DEMO_MODE flag from the public settings payload. */
export function parseDemoMode(body: unknown): boolean | null {
  const value = (body as { settings?: { demoMode?: unknown } } | null)?.settings?.demoMode;
  return typeof value === "boolean" ? value : null;
}

export type ProductJsonLdInput = {
  name: string;
  description: string;
  images: string[];
  url: string;
  /** Lowest price in integer cents; schema.org wants decimal USD. */
  priceCents: number;
  inStock: boolean;
};

/** Product structured data. Deliberately no reviews or ratings. */
export function productJsonLd(input: ProductJsonLdInput): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.name,
    description: input.description,
    image: input.images,
    brand: { "@type": "Brand", name: "Jerlia" },
    offers: {
      "@type": "Offer",
      url: input.url,
      priceCurrency: "USD",
      price: (input.priceCents / 100).toFixed(2),
      availability: input.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
  };
}

/** Organization structured data for the home page. */
export function organizationJsonLd(siteUrl: string): Record<string, unknown> {
  const base = siteUrl.replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Jerlia",
    url: `${base}/`,
    logo: `${base}/favicon.svg`,
  };
}
