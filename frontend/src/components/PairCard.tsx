import { Link } from "react-router";
import { formatPriceCents } from "../lib/format";
import { fromPriceCents } from "../lib/productPrice";
import { isPlaceholderRingImage } from "../lib/responsiveImage";
import type { Product } from "../lib/types";
import { ResponsiveImage } from "./ResponsiveImage";
import { ShapeIcon } from "./ShapeIcon";

/** One or two matching rings, right beside the buy buttons. */
export function PairCards({ products }: { products: Product[] }) {
  return (
    <section aria-labelledby="pair-card-heading" className="mt-4 border-t border-line pt-4">
      <h2 id="pair-card-heading" className="font-display text-xl leading-tight text-midnight">
        Pair it with
      </h2>
      <ul className="mt-3 space-y-2">
        {products.map((product) => {
          const photo = product.images.find((image) => !isPlaceholderRingImage(image.url));
          return (
            <li key={product.id}>
              <Link
                to={`/rings/${product.slug}`}
                className="group flex items-center gap-4 border border-line bg-white pr-4 transition-colors hover:border-blue"
              >
                <span className="flex h-20 w-20 shrink-0 items-center justify-center bg-mist text-blue">
                  {photo ? (
                    <ResponsiveImage
                      src={photo.url}
                      alt=""
                      width={160}
                      height={160}
                      sizes="80px"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ShapeIcon shape={product.shape ?? ""} className="h-9 w-9" />
                  )}
                </span>
                <span className="min-w-0 flex-1 py-2">
                  <span className="line-clamp-2 text-[15px] leading-5 text-midnight">
                    {product.name}
                  </span>
                  <span className="mt-1 block text-[13px] text-stone">
                    {product.isSetting ? "Setting from" : "from"}{" "}
                    {formatPriceCents(fromPriceCents(product))}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-medium text-blue underline decoration-blue/50 underline-offset-4 group-hover:text-midnight">
                  View
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
