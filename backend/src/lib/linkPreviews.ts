/**
 * Server-rendered link previews for the home page and ring pages. Social
 * preview bots do not run the SPA, so production Nginx sends their requests
 * for those two page types to the backend, which answers with this minimal
 * HTML document containing the meta tags. Everyone else, including search
 * engines, keeps getting the normal SPA shell.
 */
import { isOriginalImage, variantFilename } from "./imageVariants";
import { productPath, type CategorySlug } from "./categories";

export const DEFAULT_PREVIEW_TITLE = "Jerlia | Rings Made to Order";
export const DEFAULT_PREVIEW_DESCRIPTION =
  "Rings made to order in gold, platinum and silver with diamonds and coloured stones. Insured shipping to the USA. Duties shown at checkout.";

export type LinkPreviewMeta = {
  title: string;
  description: string;
  ogUrl: string;
  /** Absolute URL; always a JPEG (the ring photo 1200w variant or /og-image.jpg). */
  ogImage: string;
};

export type RingPreviewProduct = {
  name: string;
  slug: string;
  description: string;
  categorySlug?: CategorySlug;
  images: { url: string }[];
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function truncateText(value: string, max = 160): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length <= max ? normalized : `${normalized.slice(0, max - 1).trimEnd()}…`;
}

/** Joins a site-relative path onto the public site URL. */
export function absoluteUrl(value: string, base: string): string {
  if (/^https?:\/\//i.test(value)) return value;
  const trimmedBase = base.replace(/\/+$/, "");
  return `${trimmedBase}${value.startsWith("/") ? value : `/${value}`}`;
}

/**
 * The 1200w JPEG variant for a local uploaded photo, or null when the image is
 * not an /uploads original (variants only exist for uploaded photos).
 */
export function jpegPhotoVariant(imageUrl: string | null | undefined): string | null {
  const url = imageUrl?.trim() ?? "";
  if (!url.startsWith("/uploads/")) return null;
  const fileName = url.split("/").pop() ?? "";
  if (!isOriginalImage(fileName)) return null;
  return variantFilename(url, 1200, "jpg");
}

/** Absolute og:image URL: the ring photo's 1200w JPEG, otherwise /og-image.jpg. */
export function ogImageUrl(imageUrl: string | null | undefined, base: string): string {
  const variant = jpegPhotoVariant(imageUrl);
  return absoluteUrl(variant ?? "/og-image.jpg", base);
}

export function homePreviewMeta(base: string): LinkPreviewMeta {
  return {
    title: DEFAULT_PREVIEW_TITLE,
    description: DEFAULT_PREVIEW_DESCRIPTION,
    ogUrl: `${base.replace(/\/+$/, "")}/`,
    ogImage: ogImageUrl(null, base),
  };
}

export function ringPreviewMeta(product: RingPreviewProduct, base: string): LinkPreviewMeta {
  return {
    title: `${product.name} | Jerlia`,
    description: truncateText(product.description || DEFAULT_PREVIEW_DESCRIPTION),
    ogUrl: absoluteUrl(productPath(product.categorySlug ?? "rings", product.slug), base),
    ogImage: ogImageUrl(product.images[0]?.url, base),
  };
}

/** Preview for a product slug that does not exist (the SPA shows its 404 page). */
export function missingRingPreviewMeta(
  slug: string,
  base: string,
  categorySlug: CategorySlug = "rings"
): LinkPreviewMeta {
  return {
    ...homePreviewMeta(base),
    ogUrl: absoluteUrl(productPath(categorySlug, slug), base),
  };
}

export function renderPreviewHtml(meta: LinkPreviewMeta, options: { noindex: boolean }): string {
  const title = escapeHtml(meta.title);
  const description = escapeHtml(meta.description);
  const ogUrl = escapeHtml(meta.ogUrl);
  const ogImage = escapeHtml(meta.ogImage);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    <meta name="description" content="${description}" />${
      options.noindex ? '\n    <meta name="robots" content="noindex, nofollow" />' : ""
    }
    <link rel="canonical" href="${ogUrl}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${ogUrl}" />
    <meta property="og:image" content="${ogImage}" />
  </head>
  <body>
    <h1><a href="${ogUrl}">${title}</a></h1>
    <p>${description}</p>
  </body>
</html>
`;
}
