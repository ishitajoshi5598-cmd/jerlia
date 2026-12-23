import { useState } from "react";
import { Link } from "react-router";
import type { Product, ProductBadge } from "../lib/types";
import { formatPriceCents } from "../lib/format";
import { labelForMetal, metalSwatchBackground } from "../lib/catalog";
import { fromPriceCents, productHasPriceRange } from "../lib/productPrice";
import { buildRingDetailHref } from "../lib/productFilterRules";
import { ResponsiveImage } from "./ResponsiveImage";

const BADGE_LABELS: Record<ProductBadge, string> = {
  NEW: "New",
  BEST_SELLER: "Best seller",
  LIMITED: "Limited",
};

type Props = {
  product: Product;
  className?: string;
  carat?: string | null;
  metal?: string | null;
  /** Smaller mobile card (square well, 14px name); sm and up keep the full card. */
  compact?: boolean;
  /** Rings-page grid: square image, two-line name, "from" only when prices vary. */
  variant?: "default" | "catalog";
};

/**
 * Atelier Brass product card: parchment 4:5 well that morphs to an arch on
 * hover, crossfades to the on-hand (or second) photo, metal swatch dots that
 * switch to a metal-tagged image, a lime badge, Marcellus name, the lowest
 * possible "from" price in brass and a desktop-only "View" hint.
 */
export function GalleryProductCard({ product, className = "", carat = null, metal = null, compact = false, variant = "default" }: Props) {
  const [activeMetal, setActiveMetal] = useState<string>(metal ?? product.metal);

  const ringDetailPath = buildRingDetailHref(product.slug, {
    metal: activeMetal || metal,
    carat,
  });
  const baseImage = product.images[0] ?? null;
  const taggedImage =
    activeMetal && baseImage
      ? product.images.find((image) => image.metal === activeMetal) ?? null
      : null;
  const primaryImage = taggedImage ?? baseImage;
  const primaryUrl = primaryImage?.url ?? product.onHandImageUrl ?? null;

  const hoverCandidate =
    product.onHandImageUrl && product.onHandImageUrl !== primaryUrl
      ? { url: product.onHandImageUrl, altText: "" }
      : product.images.find((image) => image.url !== primaryUrl) ?? null;
  const hoverUrl = hoverCandidate?.url ?? null;

  const badgeLabel = product.badge ? BADGE_LABELS[product.badge] : null;
  const lowestPrice = fromPriceCents(product);
  const hasPriceRange = productHasPriceRange(product);
  const priceLabel =
    variant === "catalog" && !hasPriceRange
      ? formatPriceCents(lowestPrice)
      : `from ${formatPriceCents(lowestPrice)}`;
  const showCompareAt =
    product.compareAtPrice !== null && product.compareAtPrice > lowestPrice;
  const compareLabel = showCompareAt ? formatPriceCents(product.compareAtPrice as number) : null;

  const metalGroup = product.optionGroups.find(
    (group) => group.kind === "METAL_COLOUR" && group.options.length > 0
  );
  const metalOptions =
    metalGroup?.options.map((option) => ({ value: option.value, label: option.label })) ??
    [{ value: product.metal, label: labelForMetal(product.metal) }];

  const accessibleLabel = `View ${product.name}${badgeLabel ? `, ${badgeLabel}` : ""}, ${priceLabel}${
    compareLabel ? `, was ${compareLabel}` : ""
  }`;

  return (
    <article className={`gallery-card group relative flex min-w-0 flex-col ${className}`}>
      <Link
        to={ringDetailPath}
        className={`gallery-card-well relative block overflow-hidden border border-hairline bg-parchment focus-visible:outline-offset-[-2px] ${
          compact ? "aspect-square sm:aspect-[4/5]" : variant === "catalog" ? "aspect-square" : "aspect-[4/5]"
        }`}
        aria-label={accessibleLabel}
      >
        {primaryUrl ? (
          <ResponsiveImage
            src={primaryUrl}
            alt={primaryImage?.altText || product.name}
            width={900}
            height={1125}
            sizes="(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 45vw"
            className="gallery-card-img h-full w-full object-cover"
          />
        ) : (
          <span className="flex h-full w-full flex-col items-center justify-center gap-2 bg-parchment text-brass">
            <span aria-hidden="true" className="text-lg">
              &#9670;
            </span>
            <span className="font-display text-lg text-olive">{product.name}</span>
          </span>
        )}
        {hoverUrl ? (
          <ResponsiveImage
            src={hoverUrl}
            alt=""
            width={900}
            height={1125}
            sizes="(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 45vw"
            ariaHidden
            className="gallery-card-img-hover absolute inset-0 h-full w-full object-cover"
          />
        ) : null}

        {badgeLabel ? (
          <span className="absolute bottom-3 left-3 bg-lime px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-olive">
            {badgeLabel}
          </span>
        ) : null}

        <span
          className="gallery-card-view pointer-events-none absolute bottom-3 right-3 inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-linen/95 px-3 text-xs font-semibold uppercase tracking-[0.16em] text-olive shadow-sm"
          aria-hidden="true"
        >
          View <span aria-hidden="true">&rarr;</span>
        </span>
      </Link>

      <div className={`flex flex-1 flex-col px-1 ${compact ? "pb-3 pt-2 sm:pb-6 sm:pt-4" : "pb-5 pt-4 sm:pb-6"}`}>
        {metalOptions.length > 0 ? (
          <div
            className="flex flex-wrap items-center sm:-ml-2.5"
            role="group"
            aria-label={`${product.name} metals`}
          >
            {metalOptions.map((option) => {
              const selected = activeMetal === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  aria-label={`Show ${product.name} in ${option.label}`}
                  title={option.label}
                  onClick={() => setActiveMetal(option.value)}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-offset-[-2px]"
                >
                  <span
                    className={`block h-[18px] w-[18px] rounded-full border shadow-sm transition-shadow ${
                      selected
                        ? "border-brass shadow-[0_0_0_2px_rgb(var(--color-linen)),0_0_0_3px_rgb(var(--color-brass))]"
                        : "border-olive/20"
                    }`}
                    style={{ background: metalSwatchBackground(option.value) }}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        ) : null}

        <Link to={ringDetailPath} className={`group/name flex flex-1 flex-col focus-visible:outline-offset-4 ${compact ? "min-h-[44px]" : ""}`}>
          <h3 className={`font-display leading-tight text-olive transition-colors group-hover/name:text-brass ${compact ? "text-sm sm:text-xl" : "text-lg sm:text-xl"} ${variant === "catalog" ? "line-clamp-2" : ""}`}>
            {product.name}
          </h3>
          <p className={`text-sm font-medium text-brass ${compact ? "mt-1 sm:mt-1.5" : "mt-1.5"}`}>
            {priceLabel}
            {compareLabel ? (
              <span className="ml-2 text-xs font-normal text-stone line-through">
                {compareLabel}
              </span>
            ) : null}
          </p>
        </Link>
      </div>
    </article>
  );
}
