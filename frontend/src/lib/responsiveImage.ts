export const VARIANT_WIDTHS = [400, 800, 1200, 1600] as const;

export type VariantFormat = "webp" | "jpg";

/** True for uploaded raster images, which have generated responsive variants. */
export function isUploadImage(src: string): boolean {
  return src.startsWith("/uploads/") && /\.(jpe?g|png|webp)$/i.test(src);
}

/**
 * The old cartoon ring SVGs shipped in /images/rings. They are never shown:
 * a product falls back to its first real photo, then to a shape line tile.
 */
export function isPlaceholderRingImage(src: string | null | undefined): boolean {
  return Boolean(src && /^\/images\/rings\/.+\.svg$/i.test(src));
}

/** srcset for an uploaded image, or null when the source has no variants. */
export function uploadSrcSet(src: string, format: VariantFormat): string | null {
  if (!isUploadImage(src)) return null;
  const base = src.replace(/\.[^.]+$/, "");
  return VARIANT_WIDTHS.map((width) => `${base}-${width}w.${format} ${width}w`).join(", ");
}

/** URL of one generated variant, e.g. /uploads/ring.jpg -> /uploads/ring-400w.webp */
export function uploadVariantUrl(src: string, width: number, format: VariantFormat): string {
  return `${src.replace(/\.[^.]+$/, "")}-${width}w.${format}`;
}
