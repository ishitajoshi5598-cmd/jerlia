import type { ReactNode } from "react";
import { Link } from "react-router";
import { formatPriceCents } from "../lib/format";
import { STONE_TYPES, stoneListHref, type StonePrice, type StoneType } from "../lib/stones";
import { ChoiceDialog } from "./ChoiceDialog";

const STONE = <path d="M18 23h12l5 6-11 13-11-13 5-6Zm-5 6h22m-14 0 3 13 3-13" />;
/** Where each stone comes from: a growing chamber, layers of rock, a star. */
const FIGURES: Record<StoneType, ReactNode> = {
  LAB_DIAMOND: <path d="M9 17V9h30v8M15 9V4m9 5V4m9 5V4M14 17v2m7-2v2m6-2v2m7-2v2" />,
  NATURAL_DIAMOND: <path d="M4 18c7-6 12 2 20-2s13-3 20 1M4 11c8-5 13 2 20-1s14-4 20 0" />,
  MOISSANITE: <path d="M24 4v14m-5-9 10 5m0-5-10 5M10 13v6m-3-3h6m25-3v6m-3-3h6" />,
};

/** Asked once a setting is chosen: which kind of stone should go in it? */
export function StoneTypeDialog({
  prices,
  shape,
  carat,
  onClose,
}: {
  prices: StonePrice[];
  /** The cut chosen with the setting. */
  shape?: string | null;
  /** The weight chosen with the setting. */
  carat?: string;
  onClose: () => void;
}) {
  const types = STONE_TYPES.map((type) => {
    const own = prices.filter(
      (price) => price.type === type.value && (!carat || price.carat === carat),
    );
    return { ...type, from: own.length ? Math.min(...own.map((row) => row.priceCents)) : null };
  }).filter((type) => type.from !== null);

  return (
    <ChoiceDialog
      title="What kind of stone would you like?"
      intro={carat ? `Prices are for ${carat}. You choose the quality next.` : "You choose its size and quality next."}
      onClose={onClose}
    >
      <ul className="mt-6 grid gap-2 sm:grid-cols-3 sm:gap-3">
        {types.map((type) => (
          <li key={type.value}>
            <Link
              to={stoneListHref({ type: type.value, shape, carat })}
              onClick={onClose}
              className="flex h-full items-center gap-4 border border-line bg-white p-4 transition-colors hover:border-blue hover:bg-mist sm:flex-col sm:px-3 sm:pb-5 sm:pt-6 sm:text-center"
            >
              <svg
                width="56"
                height="56"
                viewBox="0 0 48 48"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="shrink-0 text-blue"
              >
                {FIGURES[type.value]}
                {STONE}
              </svg>
              <span className="min-w-0">
                <span className="block font-display text-lg leading-tight text-midnight">
                  {type.plural}
                </span>
                <span className="mt-1 block text-[13px] leading-5 text-stone">{type.note}</span>
                <span className="mt-1.5 block text-sm font-medium text-midnight">
                  from {formatPriceCents(type.from ?? 0)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </ChoiceDialog>
  );
}
