import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { designName, fetchReadyPieces, readyOptions } from "../lib/readyPieces";
import { formatPriceCents } from "../lib/format";
import type { Product } from "../lib/types";

const words = (value: string) => value.toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

/**
 * In the product box, a ready-to-ship ring first lists the finished pieces of its design.
 * The page below stays hidden until one piece is chosen.
 */
export function InStockChoices({ product, onPickCarat }: { product: Product; onPickCarat: (value: string) => void }) {
  const state = useLocation().state as { background?: unknown; piece?: boolean; carat?: string } | null;
  const listing = Boolean(state?.background) && !state?.piece;
  const [items, setItems] = useState<Product[] | null>(null);
  const top = useRef<HTMLElement>(null);

  useEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
  }, [listing]);

  useEffect(() => {
    let cancelled = false;
    fetchReadyPieces("rings")
      .then((all) => !cancelled && setItems(all.filter((item) => designName(item.name) === designName(product.name))))
      .catch(() => !cancelled && setItems([]));
    return () => {
      cancelled = true;
    };
  }, [product.name]);

  // Apply the carat of the card that was clicked.
  useEffect(() => {
    if (!listing && state?.carat) onPickCarat(state.carat);
  }, [listing, product.id, state?.carat]);

  if (!listing) return <span ref={top} />;
  if (items?.length === 0) return null;
  return (
    <section ref={top} className="[&~*]:hidden" aria-label="Rings ready to ship">
      <h2 className="font-display text-3xl text-midnight">You’ve selected {designName(product.name)}</h2>
      <p className="mb-5 mt-1 text-sm text-stone">{items ? "Each ring below is already made. Choose one." : "Loading…"}</p>
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {items?.flatMap(readyOptions).map(({ item, carat, price }) => (
          <li key={`${item.id}-${carat}`}>
            <Link to={`/rings/${item.slug}`} state={{ ...state, piece: true, carat }} className="block text-midnight">
              <span className="block aspect-[4/5] overflow-hidden bg-mist">
                {item.images[0] ? <img src={item.images[0].url} alt="" loading="lazy" className="h-full w-full object-cover" /> : null}
              </span>
              <span className="mt-2 block font-display leading-tight">{carat ? `${carat} ${item.shape ? words(item.shape).toLowerCase() : ""} ${words(item.stone).toLowerCase()}` : item.name}</span>
              <span className="block text-sm">{formatPriceCents(price)}</span>
              <span className="block text-xs text-stone">{words(item.metal)}</span>
              {item.dispatchDays ? <span className="block text-xs text-stone">Ships in {item.dispatchDays} business days</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
