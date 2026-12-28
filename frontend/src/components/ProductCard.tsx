import { Link } from "react-router";
import type { Product } from "../lib/types";
import { labelForMetal, labelForShape } from "../lib/catalog";
import { formatPriceCents } from "../lib/format";
import { ResponsiveImage } from "./ResponsiveImage";
import { isPlaceholderRingImage } from "../lib/responsiveImage";
import { productPath } from "../lib/categories";
import { ShapeIcon } from "./ShapeIcon";

type Props = {
  product: Product;
};

/** Shared legacy product card, kept in the same language as the gallery card. */
export function ProductCard({ product }: Props) {
  const realImages = product.images.filter((image) => !isPlaceholderRingImage(image.url));
  const image = realImages[0];
  const hoverImage = realImages[1];
  const shapeLabel = labelForShape(product.shape);
  const meta = [labelForMetal(product.metal), shapeLabel].filter(Boolean).join(", ");

  return (
    <article className="product-card group">
      <Link
        to={productPath(product)}
        className="block focus-visible:outline-offset-4"
        aria-label={`View ${product.name}${shapeLabel ? `, ${shapeLabel} shape` : ""}`}
      >
        <div className="product-card-inner">
          <div className="relative aspect-square overflow-hidden bg-mist">
            {image ? (
              <ResponsiveImage
                src={image.url}
                alt={image.altText}
                width={1200}
                height={1200}
                sizes="(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 45vw"
                className="product-card-img h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-blue" aria-hidden="true">
                <ShapeIcon shape={product.shape ?? ""} className="h-10 w-10" />
              </div>
            )}
            {hoverImage ? (
              <ResponsiveImage
                src={hoverImage.url}
                alt=""
                width={1200}
                height={1200}
                sizes="(min-width: 1024px) 22vw, (min-width: 640px) 30vw, 45vw"
                ariaHidden
                className="product-card-img-hover absolute inset-0 h-full w-full object-cover"
              />
            ) : null}
          </div>
          <div className="pt-3">
            <h3 className="font-display text-[18px] leading-tight text-midnight">
              {product.name}
            </h3>
            {meta ? <p className="mt-1 text-[13px] leading-5 text-stone">{meta}</p> : null}
            <p className="mt-1.5 text-sm font-medium text-midnight">
              <span className="relative inline-block after:absolute after:-bottom-1 after:left-0 after:h-px after:w-7 after:bg-champagne">
                {formatPriceCents(product.basePrice)}
              </span>
            </p>
          </div>
        </div>
      </Link>
    </article>
  );
}
