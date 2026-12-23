import { forwardRef } from "react";
import { uploadSrcSet, uploadVariantUrl } from "../lib/responsiveImage";

type Props = {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** Required for srcset images: how wide the image is rendered. */
  sizes?: string;
  className?: string;
  style?: React.CSSProperties;
  loading?: "lazy" | "eager";
  fetchPriority?: "high" | "low" | "auto";
  decoding?: "async" | "sync" | "auto";
  /** Marks the image as decorative for assistive technology. */
  ariaHidden?: boolean;
  draggable?: boolean;
};

/**
 * Uploaded images are served as WebP with a JPEG fallback at
 * 400/800/1200/1600px (generated on upload). Other sources (SVGs, external
 * images) render as a plain img. The hero passes loading="eager" and
 * fetchPriority="high" to stay the LCP image.
 */
export const ResponsiveImage = forwardRef<HTMLImageElement, Props>(function ResponsiveImage(
  {
    src,
    alt,
    width,
    height,
    sizes,
    className = "",
    style,
    loading = "lazy",
    fetchPriority,
    decoding = "async",
    ariaHidden,
    draggable,
  },
  ref
) {
  const webpSet = uploadSrcSet(src, "webp");
  const jpgSet = uploadSrcSet(src, "jpg");
  const priorityAttrs = fetchPriority ? { fetchpriority: fetchPriority } : {};

  if (!webpSet || !jpgSet) {
    return (
      <img
        ref={ref}
        src={src}
        alt={alt}
        width={width}
        height={height}
        className={className}
        style={style}
        loading={loading}
        decoding={decoding}
        aria-hidden={ariaHidden || undefined}
        draggable={draggable}
        {...priorityAttrs}
      />
    );
  }

  return (
    <picture className="contents">
      <source type="image/webp" srcSet={webpSet} sizes={sizes} />
      <img
        ref={ref}
        src={uploadVariantUrl(src, 800, "jpg")}
        srcSet={jpgSet}
        sizes={sizes}
        alt={alt}
        width={width}
        height={height}
        className={className}
        style={style}
        loading={loading}
        decoding={decoding}
        aria-hidden={ariaHidden || undefined}
        draggable={draggable}
        {...priorityAttrs}
      />
    </picture>
  );
});
