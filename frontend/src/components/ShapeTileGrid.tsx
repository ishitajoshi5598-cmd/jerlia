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
        const tileClass = `flex h-24 w-full flex-col items-center justify-center gap-1 border px-1 text-center transition-colors focus-visible:outline-offset-2 ${
          active
            ? "border-brass bg-linen shadow-[inset_0_0_0_1px_rgb(var(--color-brass))]"
            : "border-hairline hover:border-brass"
        }`;
        const inner = (
          <>
            <ShapeIcon shape={shape.value} className="h-6 w-6 text-olive" />
            <span className="font-display text-[13px] leading-tight text-olive">{label}</span>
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
