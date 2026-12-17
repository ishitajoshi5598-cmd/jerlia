import { Link } from "react-router";
import type { Product } from "../lib/types";
import { formatPriceCents } from "../lib/format";

type Props = {
  product: Product;
};

export function ProductCard({ product }: Props) {
  const image = product.images[0];
  const hoverImage = product.images[1];
  return (
    <article className="group">
      <Link to={`/rings/${product.slug}`} className="block" aria-label={`View ${product.name}`}>
        <div className="relative aspect-square overflow-hidden bg-mist">
          {image ? (
            <img
              src={image.url}
              alt={image.altText}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full" aria-hidden="true" />
          )}
          {hoverImage ? (
            <img
              src={hoverImage.url}
              alt=""
              loading="lazy"
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300 ease-out group-hover:opacity-100"
            />
          ) : null}
        </div>
        <div className="pt-3">
          <h3 className="text-sm font-medium leading-snug text-ink-900">{product.name}</h3>
          <p className="mt-1 text-sm text-ink-500">{formatPriceCents(product.basePrice)}</p>
        </div>
      </Link>
    </article>
  );
}
