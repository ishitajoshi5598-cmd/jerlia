import { Link } from "react-router";
import { formatPriceShort } from "../lib/format";
import { fromPriceCents } from "../lib/productPrice";
import { isPlaceholderRingImage } from "../lib/responsiveImage";
import { splitRingName } from "../lib/ringName";
import type { Product } from "../lib/types";
import { productPath } from "../lib/categories";
import { ResponsiveImage } from "./ResponsiveImage";
import { ShapeIcon } from "./ShapeIcon";

/** One or two matching rings, right beside the buy buttons. */
export function PairCards({ products }: { products: Product[] }) {
  return (
    <section aria-labelledby="pair-card-heading" className="mt-8 border-t border-line pt-6">
      <h2 id="pair-card-heading" className="font-display text-xl leading-tight text-midnight">
        Pair it with
      </h2>
      <ul className="mt-3 space-y-2">
        {products.map((product) => {
          const photo = product.images.find((image) => !isPlaceholderRingImage(image.url));
          const { title, detail } = splitRingName(product.name);
          return (
            <li key={product.id}>
              <Link to={productPath(product)} className="group flex items-center gap-4">
                <span className="flex h-20 w-20 shrink-0 items-center justify-center bg-white text-midnight">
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
                  <span className="block font-display text-lg leading-6 text-midnight">
                    {title}
                  </span>
                  {detail ? (
                    <span className="block text-[13px] leading-5 text-stone">{detail}</span>
                  ) : null}
                  <span className="mt-1 block text-[13px] text-stone">
                    {product.isSetting ? "Setting from" : "from"}{" "}
                    {formatPriceShort(fromPriceCents(product))}
                  </span>
                </span>
                <span className="shrink-0 text-sm text-midnight underline decoration-midnight/30 underline-offset-4 transition-colors group-hover:decoration-midnight">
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
