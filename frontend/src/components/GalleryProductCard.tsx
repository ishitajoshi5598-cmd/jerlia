import { Link } from "react-router";
import type { Product, ProductBadge } from "../lib/types";
import { formatPriceCents } from "../lib/format";
import { labelForMetal, labelForShape, labelForStone, metalSwatchBackground } from "../lib/catalog";
import { useOnHandView } from "../lib/onHandPreference";

const BADGE_LABELS: Record<ProductBadge, string> = {
  NEW: "New",
  BEST_SELLER: "Best seller",
  LIMITED: "Limited",
};

type Props = {
  product: Product;
  className?: string;
  carat?: string | null;
};

/**
 * Large-image, edge-to-edge gallery card: square image on #F5F5F5, hairline
 * cell borders come from the grid, second image + metal swatch on hover/focus.
 */
export function GalleryProductCard({ product, className = "", carat = null }: Props) {
  const ringDetailPath = carat
    ? `/rings/${product.slug}?carat=${encodeURIComponent(carat)}`
    : `/rings/${product.slug}`;
  const onHandView = useOnHandView();
  const mainImage = product.images[0];
  const primaryUrl =
    onHandView && product.onHandImageUrl ? product.onHandImageUrl : mainImage?.url ?? null;
  const hoverImage = product.images[1];
  const badgeLabel = product.badge ? BADGE_LABELS[product.badge] : null;
  const showCompareAt =
    product.compareAtPrice !== null && product.compareAtPrice > product.basePrice;
  const priceLabel = formatPriceCents(product.basePrice);
  const compareLabel = showCompareAt ? formatPriceCents(product.compareAtPrice as number) : null;
  const metalLabel = labelForMetal(product.metal);
  const stoneLabel = labelForStone(product.stone);
  const shapeLabel = labelForShape(product.shape);
  const detailsLabel = [metalLabel, stoneLabel, shapeLabel].filter(Boolean).join(", ");
  const accessibleLabel = `View ${product.name}${badgeLabel ? `, ${badgeLabel}` : ""}, ${priceLabel}${
    compareLabel ? `, was ${compareLabel}` : ""
  }, ${detailsLabel}`;

  return (
    <article
      className={`gallery-card group relative flex min-w-0 flex-col bg-paper ${className}`}
    >
      <Link
        to={ringDetailPath}
        className="flex h-full flex-col focus-visible:outline-offset-[-2px]"
        aria-label={accessibleLabel}
      >
        <div className="relative aspect-square overflow-hidden bg-[#F5F5F5]">
          {primaryUrl ? (
            <img
              src={primaryUrl}
              alt={mainImage?.altText || product.name}
              width={900}
              height={900}
              loading="lazy"
              decoding="async"
              className="gallery-card-img h-full w-full object-cover"
            />
          ) : null}
          {hoverImage ? (
            <img
              src={hoverImage.url}
              alt=""
              width={900}
              height={900}
              loading="lazy"
              decoding="async"
              aria-hidden="true"
              className="gallery-card-img-hover absolute inset-0 h-full w-full object-cover"
            />
          ) : null}

          {badgeLabel ? (
            <span className="absolute left-3 top-3 border border-ink-900 bg-paper/90 px-2 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-ink-900">
              {badgeLabel}
            </span>
          ) : null}

          <span className="gallery-card-swatches pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5">
            <span
              className="block h-5 w-5 rounded-full border border-ink-900/20 shadow-sm"
              style={{ background: metalSwatchBackground(product.metal) }}
              aria-hidden="true"
            />
            <span className="sr-only">{metalLabel}</span>
          </span>
        </div>

        <div className="flex flex-1 flex-col px-3 pb-5 pt-3 sm:px-4 sm:pb-6 sm:pt-4">
          <h3 className="font-serif text-lg font-medium leading-tight text-ink-900 sm:text-xl">
            {product.name}
          </h3>
          <p className="mt-1.5 text-sm text-ink-700">
            {priceLabel}
            {compareLabel ? (
              <span className="ml-2 text-xs text-ink-500 line-through">{compareLabel}</span>
            ) : null}
          </p>
          <p className="mt-1 text-xs leading-5 text-ink-500">
            {metalLabel} &middot; {stoneLabel}
            {shapeLabel ? <> &middot; {shapeLabel}</> : null}
          </p>
        </div>
      </Link>
    </article>
  );
}
