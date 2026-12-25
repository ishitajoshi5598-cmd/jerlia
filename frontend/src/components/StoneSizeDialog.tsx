import { useState } from "react";
import { Link } from "react-router";
import { ChoiceDialog } from "./ChoiceDialog";
import { StoneDrawing } from "./graphics/StoneDrawing";
import { formatShape } from "../lib/catalog";
import { formatPriceCents } from "../lib/format";
import { formatStoneSize, parseCarat, stoneSizeMm } from "../lib/stoneGeometry";
import type { ProductOption } from "../lib/types";

/** Every weight this ring comes in, side by side at one scale, with the full price. */
export function StoneSizeDialog({
  shape,
  stone,
  options,
  selected,
  priceFor,
  onChoose,
  onClose,
}: {
  shape: string | null;
  stone: string;
  options: ProductOption[];
  selected: string;
  /** The price of the whole ring with this weight. */
  priceFor: (option: ProductOption) => number;
  onChoose: (value: string) => void;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState(selected);
  const shapeName = shape ? formatShape(shape).toLowerCase() : null;
  return (
    <ChoiceDialog
      wide
      title="Choose your stone"
      intro={
        shapeName
          ? `The ${shapeName} stones are drawn to one scale. Each price is for the finished ring.`
          : "Each price is for the finished ring."
      }
      onClose={onClose}
    >
      <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        {options.map((option) => {
          const size = stoneSizeMm(shape, parseCarat(option.value), stone);
          const active = picked === option.value;
          return (
            <li key={option.value}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => setPicked(option.value)}
                className={`flex h-full w-full flex-col items-center border px-2 pb-3 pt-3 text-center transition-colors ${
                  active
                    ? "border-blue bg-mist shadow-[inset_0_0_0_1px_rgb(var(--color-blue))]"
                    : "border-line bg-white hover:border-blue"
                }`}
              >
                {shape && size ? (
                  <span className="flex h-[84px] items-center justify-center text-blue">
                    <StoneDrawing shape={shape} size={size} pxPerMm={4.6} />
                  </span>
                ) : null}
                <span className="font-display text-xl text-midnight">
                  {parseCarat(option.value) ?? option.label} carat
                </span>
                {size ? (
                  <span className="mt-0.5 text-[13px] text-stone">
                    about {formatStoneSize(size)}
                  </span>
                ) : null}
                <span className="mt-1.5 text-sm font-medium tabular-nums text-midnight">
                  {formatPriceCents(priceFor(option))}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="sticky bottom-0 -mx-5 mt-2 bg-paper px-5 py-3 sm:mx-0 sm:px-0">
        <button type="button" onClick={() => onChoose(picked)} className="btn-primary w-full">
          Use this stone
        </button>
      </div>
      {shape ? (
        <Link
          to="/shapes"
          className="flex min-h-[44px] items-center justify-center text-sm font-medium text-blue underline decoration-blue/50 underline-offset-4 hover:text-midnight"
        >
          See other stone shapes
        </Link>
      ) : null}
    </ChoiceDialog>
  );
}
