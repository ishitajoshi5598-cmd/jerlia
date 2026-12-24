import { useState } from "react";
import { Link } from "react-router";
import type { Product, ProductBadge } from "../lib/types";
import { formatPriceCents } from "../lib/format";
import { labelForMetal, labelForShape, metalSwatchBackground } from "../lib/catalog";
import { fromPriceCents, productHasPriceRange } from "../lib/productPrice";
import { buildRingDetailHref } from "../lib/productFilterRules";
import { ResponsiveImage } from "./ResponsiveImage";
import { isPlaceholderRingImage } from "../lib/responsiveImage";
import { ShapeIcon } from "./ShapeIcon";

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
  /** Kept for callers that switch to a denser card on phones. */
  compact?: boolean;
  /** Rings-page grid keeps the same card, with a two-line name. */
  variant?: "default" | "catalog";
  /** The row of metal colours under the price. */
  showMetals?: boolean;
};

/**
 * Jerlia product card: a square mist image well with no border, a second
 * photo on hover, a serif name, metal and shape in stone, a midnight price
 * with a short champagne rule, 12px metal swatches and an outlined blue pill.
 */
export function GalleryProductCard({
  product,
  className = "",
  carat = null,
  metal = null,
  compact = false,
  variant = "default",
  showMetals = true,
}: Props) {
  const [activeMetal, setActiveMetal] = useState<string>(metal ?? product.metal);

  const ringDetailPath = buildRingDetailHref(product.slug, {
    metal: activeMetal || metal,
    carat,
  });
  const realImages = product.images.filter((image) => !isPlaceholderRingImage(image.url));
  const baseImage = realImages[0] ?? null;
  const taggedImage =
    activeMetal && baseImage
      ? realImages.find((image) => image.metal === activeMetal) ?? null
      : null;
  const primaryImage = taggedImage ?? baseImage;
  const primaryUrl = primaryImage?.url ?? product.onHandImageUrl ?? null;

  const hoverCandidate =
    product.onHandImageUrl && product.onHandImageUrl !== primaryUrl
      ? { url: product.onHandImageUrl, altText: "" }
      : realImages.find((image) => image.url !== primaryUrl) ?? null;
  const hoverUrl = hoverCandidate?.url ?? null;

  const badgeLabel = product.badge
    ? BADGE_LABELS[product.badge]
    : product.madeToOrder
      ? "Made to order"
      : null;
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
  const swatches = metalOptions.slice(0, 3);
  const activeMetalLabel =
    metalOptions.find((option) => option.value === activeMetal)?.label ??
    labelForMetal(activeMetal);
  const shapeLabel = labelForShape(product.shape);
  const metaLine = [activeMetalLabel, shapeLabel].filter(Boolean).join(", ");

  const accessibleLabel = `View ${product.name}${badgeLabel ? `, ${badgeLabel}` : ""}, ${priceLabel}${
    compareLabel ? `, was ${compareLabel}` : ""
  }`;

  return (
    <article className={`gallery-card group relative flex min-w-0 flex-col ${className}`}>
      <Link
        to={ringDetailPath}
        className={`gallery-card-well relative block overflow-hidden bg-mist focus-visible:outline-offset-[-2px] ${
          compact ? "aspect-square sm:aspect-square" : "aspect-square"
        }`}
        aria-label={accessibleLabel}
      >
        {primaryUrl ? (
          <ResponsiveImage
            src={primaryUrl}
            alt={primaryImage?.altText || product.name}
            width={900}
            height={900}
            sizes="(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 45vw"
            className="gallery-card-img h-full w-full object-cover"
          />
        ) : (
          <span className="flex h-full w-full flex-col items-center justify-center gap-2 bg-mist text-blue">
            <ShapeIcon shape={product.shape ?? ""} className="h-10 w-10" />
            <span className="font-display text-lg text-midnight">{product.name}</span>
          </span>
        )}
        {hoverUrl ? (
          <ResponsiveImage
            src={hoverUrl}
            alt=""
            width={900}
            height={900}
            sizes="(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 45vw"
            ariaHidden
            className="gallery-card-img-hover absolute inset-0 h-full w-full object-cover"
          />
        ) : null}

        {badgeLabel ? (
          <span className="absolute left-3 top-3 inline-flex items-center rounded-full border border-blue bg-white/90 px-2.5 py-1 text-[13px] font-medium text-blue">
            {badgeLabel}
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col pt-3">
        <Link
          to={ringDetailPath}
          className="group/name flex flex-col focus-visible:outline-offset-4"
        >
          <h3
            className={`font-display text-[18px] leading-tight text-midnight transition-colors group-hover/name:text-blue ${
              variant === "catalog" ? "line-clamp-2" : ""
            }`}
          >
            {product.name}
          </h3>
          {metaLine ? <p className="mt-1 text-[13px] leading-5 text-stone">{metaLine}</p> : null}
        </Link>

        <div className="mt-auto pt-2">
          <p className="text-sm font-medium text-midnight">
            <span className="relative inline-block after:absolute after:-bottom-1 after:left-0 after:h-px after:w-7 after:bg-champagne">
              {priceLabel}
            </span>
            {compareLabel ? (
              <span className="ml-2 text-xs font-normal text-stone line-through">
                {compareLabel}
              </span>
            ) : null}
          </p>

          {showMetals && swatches.length > 0 ? (
            <div
              className="-ml-2.5 mt-1 flex items-center"
              role="group"
              aria-label={`${product.name} metals`}
            >
              {swatches.map((option) => {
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
                      className={`block h-3 w-3 rounded-full border transition-shadow ${
                        selected
                          ? "border-blue shadow-[0_0_0_2px_rgb(var(--color-white)),0_0_0_3px_rgb(var(--color-blue))]"
                          : "border-midnight/20"
                      }`}
                      style={{ background: metalSwatchBackground(option.value) }}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}
