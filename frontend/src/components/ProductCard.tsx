import { useRef } from "react";
import { Link } from "react-router";
import type { Product } from "../lib/types";
import { labelForShape } from "../lib/catalog";
import { formatPriceCents } from "../lib/format";
import { ResponsiveImage } from "./ResponsiveImage";

type Props = {
  product: Product;
};

export function ProductCard({ product }: Props) {
  const image = product.images[0];
  const hoverImage = product.images[1];
  const shapeLabel = labelForShape(product.shape);
  const cardRef = useRef<HTMLElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);

  function handleMouseMove(e: React.MouseEvent<HTMLElement>) {
    const el = innerRef.current;
    if (!el) return;
    if (typeof window.matchMedia !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty("--tilt-y", `${(px * 6).toFixed(2)}deg`);
    el.style.setProperty("--tilt-x", `${(-py * 6).toFixed(2)}deg`);
  }

  function resetTilt() {
    const el = innerRef.current;
    if (!el) return;
    el.style.setProperty("--tilt-y", "0deg");
    el.style.setProperty("--tilt-x", "0deg");
  }

  return (
    <article
      ref={cardRef}
      className="product-card group"
      onMouseMove={handleMouseMove}
      onMouseLeave={resetTilt}
    >
      <Link
        to={`/rings/${product.slug}`}
        className="block"
        aria-label={`View ${product.name}${shapeLabel ? `, ${shapeLabel} shape` : ""}`}
      >
        <div ref={innerRef} className="product-card-inner">
          <div className="relative aspect-square overflow-hidden bg-ivory-50">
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
              <div className="h-full w-full" aria-hidden="true" />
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
            <span className="product-card-view" aria-hidden="true">
              View
            </span>
          </div>
          <div className="pt-3.5">
            <h3 className="font-serif text-xl font-medium leading-tight text-ink-900">
              {product.name}
            </h3>
            <p className="mt-1 text-sm text-ink-600">{formatPriceCents(product.basePrice)}</p>
            {shapeLabel ? <p className="mt-1 text-xs text-ink-500">{shapeLabel}</p> : null}
          </div>
        </div>
      </Link>
    </article>
  );
}
