import { stonePaths, stoneSizeMm } from "../../lib/stoneGeometry";

/**
 * Small line icon for every shape Jerlia sells, for menus, filters and rows.
 * The outlines are the real proportions of each cut (see lib/stoneGeometry),
 * reduced to the table and its spokes so they stay clear at 24 px.
 */

const BOX = 64;

/** Fits a one carat stone of this shape into a box of the given size. */
function fitted(shape: string, maxWidth: number, maxLength: number) {
  const size = stoneSizeMm(shape, 1);
  if (!size) return null;
  const scale = Math.min(maxWidth / size.width, maxLength / size.length);
  const drawn = { width: size.width * scale, length: size.length * scale };
  return stonePaths(shape, drawn, true);
}

function Stone({
  shape,
  width = 46,
  length = 54,
  transform = `translate(${BOX / 2} ${BOX / 2})`,
}: {
  shape: string;
  width?: number;
  length?: number;
  transform?: string;
}) {
  const paths = fitted(shape, width, length);
  if (!paths) return null;
  return (
    <g transform={transform}>
      <path d={paths.outline} />
      <path d={paths.facets} />
    </g>
  );
}

export function DiamondShape({
  shape,
  className = "h-8 w-8",
}: {
  shape: string;
  className?: string;
}) {
  return (
    <svg
      viewBox={`0 0 ${BOX} ${BOX}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {shape === "TOI_ET_MOI" ? (
        // "You and me": two different stones leaning towards each other.
        <>
          <Stone shape="PEAR" width={24} length={37} transform="translate(17 26) rotate(-18)" />
          <Stone shape="EMERALD" width={23} length={33} transform="translate(46 38) rotate(-18)" />
        </>
      ) : stoneSizeMm(shape, 1) ? (
        <Stone shape={shape} />
      ) : (
        // No shape given: a plain band.
        <>
          <circle cx="32" cy="32" r="22" />
          <circle cx="32" cy="32" r="16" />
        </>
      )}
    </svg>
  );
}
