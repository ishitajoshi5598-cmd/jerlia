import { Link } from "react-router";
import { ShapeIcon } from "./ShapeIcon";
import { labelForShape } from "../lib/catalog";
import type { PublicShapeCount } from "../lib/homeApi";

type Props = {
  shapes: PublicShapeCount[];
  /** Link mode: where each tile points. */
  hrefFor?: (shape: PublicShapeCount) => string;
  /** Button mode: called when a tile is tapped (used on the Rings page). */
  onSelect?: (shape: PublicShapeCount) => void;
  selected?: string;
  className?: string;
};

/**
 * Compact shape tiles (line icon, name, ring count) shared by the home page,
 * the Shapes page and the Rings page. Counts come from the catalogue data.
 */
export function ShapeTileGrid({
  shapes,
  hrefFor,
  onSelect,
  selected,
  className = "",
}: Props) {
  return (
    <ul className={className}>
      {shapes.map((shape) => {
        const label = labelForShape(shape.value);
        const countLabel = `${shape.count} ${shape.count === 1 ? "ring" : "rings"}`;
        const ariaLabel = `Shop ${label} rings, ${countLabel}`;
        const active = selected === shape.value;
        const tileClass = `flex min-h-[96px] w-full flex-col items-center justify-center gap-1.5 px-1 py-3 text-center transition-colors focus-visible:outline-offset-2 ${
          active
            ? "bg-serenity/40 text-midnight"
            : "bg-mist/60 hover:bg-mist"
        }`;
        const inner = (
          <>
            <ShapeIcon shape={shape.value} className="h-8 w-8 text-blue" />
            <span className="font-display text-[13px] leading-tight text-midnight">{label}</span>
            <span className="text-xs text-stone">{countLabel}</span>
          </>
        );
        return (
          <li key={shape.value} className="min-w-0">
            {onSelect ? (
              <button
                type="button"
                onClick={() => onSelect(shape)}
                aria-pressed={active}
                aria-label={ariaLabel}
                className={tileClass}
              >
                {inner}
              </button>
            ) : (
              <Link
                to={hrefFor ? hrefFor(shape) : shape.href}
                aria-label={ariaLabel}
                className={tileClass}
              >
                {inner}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
