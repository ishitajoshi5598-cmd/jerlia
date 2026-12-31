import { useLocation } from "react-router";
import { Link } from "react-router";
import type { Product, ProductBadge } from "../lib/types";
import { formatPriceCents, formatPriceShort } from "../lib/format";
import { splitRingName } from "../lib/ringName";
import { labelForMetal, labelForShape } from "../lib/catalog";
import { fromPriceCents, productHasPriceRange } from "../lib/productPrice";
import { productDetailHref } from "../lib/productFilterRules";
import { categoryRules } from "../lib/categories";
import { pictureFitsStyle, ringPicture } from "../lib/stonePictures";
import { ResponsiveImage } from "./ResponsiveImage";
import { isPlaceholderRingImage } from "../lib/responsiveImage";
import { ShapeIcon } from "./ShapeIcon";
import { SaveRingButton } from "./SaveRingButton";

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
  /** The cut being browsed: a setting is shown made for it. */
  shape?: string | null;
  /** Kept for callers that switch to a denser card on phones. */
  compact?: boolean;
  /** Rings-page grid keeps the same card, with a two-line name. */
  variant?: "default" | "catalog";
  /** Photo, the ring's own name and its price: no badge or small print. */
  quiet?: boolean;
};

/**
 * Aaveri product card: a square mist image well with no border, a second
 * photo on hover, a serif name, metal and shape in stone, a midnight price
 * with a short champagne rule and an outlined blue pill.
 */
export function GalleryProductCard({
  product,
  className = "",
  carat = null,
  metal = null,
  shape = null,
  compact = false,
  variant = "default",
  quiet = false,
}: Props) {
  const location = useLocation();
  const activeMetal = metal ?? product.metal;
  const rules = categoryRules(product.category?.slug);

  const ringDetailPath = productDetailHref(product, {
    metal: activeMetal,
    carat,
    shape: product.isSetting ? shape : null,
  });
  const otherCut =
    product.isSetting && shape && shape !== product.shape && pictureFitsStyle(product.style)
      ? ringPicture(shape, activeMetal).url
      : null;
  const realImages = product.images.filter((image) => !isPlaceholderRingImage(image.url));
  const baseImage = realImages[0] ?? null;
  const taggedImage =
    activeMetal && baseImage
      ? (realImages.find((image) => image.metal === activeMetal) ?? null)
      : null;
  const primaryImage = taggedImage ?? baseImage;
  const photoUrl = primaryImage?.url ?? product.onHandImageUrl ?? null;
  const primaryUrl = photoUrl ?? otherCut;

  const hoverCandidate =
    product.onHandImageUrl && product.onHandImageUrl !== primaryUrl
      ? { url: product.onHandImageUrl, altText: "" }
      : (realImages.find((image) => image.url !== primaryUrl) ?? null);
  const hoverUrl = otherCut ?? hoverCandidate?.url ?? null;

  const formatPrice = quiet ? formatPriceShort : formatPriceCents;
  const { title, detail } = splitRingName(product.name);
  const badgeLabel = product.badge
    ? BADGE_LABELS[product.badge]
    : product.madeToOrder
      ? "Made to order"
      : null;
  const lowestPrice = fromPriceCents(product);
  const hasPriceRange = productHasPriceRange(product);
  const priceLabel = product.isSetting
    ? `Setting from ${formatPrice(lowestPrice)}`
    : variant === "catalog" && !hasPriceRange
      ? formatPrice(lowestPrice)
      : `from ${formatPrice(lowestPrice)}`;
  const showCompareAt = product.compareAtPrice !== null && product.compareAtPrice > lowestPrice;
  const compareLabel = showCompareAt ? formatPriceCents(product.compareAtPrice as number) : null;

  const metalGroup = product.optionGroups.find(
    (group) => group.kind === "METAL_COLOUR" && group.options.length > 0,
  );
  const activeMetalLabel =
    metalGroup?.options.find((option) => option.value === activeMetal)?.label ??
    labelForMetal(activeMetal);
  const shapeLabel = otherCut
    ? `made for ${labelForShape(shape).toLowerCase()} stones too`
    : labelForShape(product.shape);
  const metaLine = quiet ? detail : [activeMetalLabel, shapeLabel].filter(Boolean).join(", ");

  const accessibleLabel = `View ${product.name}${badgeLabel ? `, ${badgeLabel}` : ""}, ${priceLabel}${
    compareLabel ? `, was ${compareLabel}` : ""
  }`;

  return (
    <article
      className={`gallery-card group relative flex min-w-0 flex-col ${quiet ? "gallery-card-quiet" : ""} ${className}`}
    >
      <div className="relative">
        <Link
          to={ringDetailPath}
          state={{ background: location }}
          className={`gallery-card-well relative block overflow-hidden bg-mist focus-visible:outline-offset-[-2px] ${
            variant === "catalog" ? "!rounded-lg" : ""
          } ${compact ? "aspect-square sm:aspect-square" : "aspect-square"}`}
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

          {badgeLabel && !quiet ? (
            <span className="absolute left-3 top-3 inline-flex items-center rounded-full border border-blue bg-white/90 px-2.5 py-1 text-[13px] font-medium text-blue">
              {badgeLabel}
            </span>
          ) : null}
        </Link>
        <SaveRingButton
          slug={product.slug}
          name={product.name}
          itemNoun={rules.itemNoun}
          className="absolute bottom-2 right-2 z-10 rounded-full bg-white/90"
        />
      </div>

      <div className="flex flex-1 flex-col pt-3">
        <Link
          to={ringDetailPath}
          state={{ background: location }}
          className="group/name flex flex-col focus-visible:outline-offset-4"
        >
          <h3
            className={`font-display leading-tight text-midnight transition-colors group-hover/name:text-blue ${
              quiet ? "text-[22px]" : "text-[18px]"
            } ${variant === "catalog" ? "line-clamp-2" : ""}`}
          >
            {quiet ? title : product.name}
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
        </div>
      </div>
    </article>
  );
}
