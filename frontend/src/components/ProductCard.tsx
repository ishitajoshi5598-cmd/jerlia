import { Link } from "react-router-dom";
import type { Product } from "../lib/types";
import { formatPriceCents } from "../lib/format";

type Props = {
  product: Product;
};

function formatLabel(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function ProductCard({ product }: Props) {
  const image = product.images[0];
  return (
    <article className="group">
      <Link to={`/rings/${product.slug}`} className="block" aria-label={`View ${product.name}`}>
        <div className="aspect-[4/5] overflow-hidden bg-ivory-100 border border-line">
          {image ? (
            <img
              src={image.url}
              alt={image.altText}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.02]"
            />
          ) : (
            <div className="h-full w-full" aria-hidden="true" />
          )}
        </div>
        <div className="pt-4">
          <p className="text-xs tracking-wideish uppercase text-ink-500">
            {formatLabel(product.metal)}
            {product.stone !== "NONE" && (
              <>
                {" "}<span aria-hidden="true">/</span> {formatLabel(product.stone)}
              </>
            )}
          </p>
          <h3 className="mt-2 font-serif text-2xl leading-tight text-ink-900">{product.name}</h3>
          <p className="mt-2 text-sm text-ink-700">{formatPriceCents(product.basePrice)}</p>
        </div>
      </Link>
    </article>
  );
}

