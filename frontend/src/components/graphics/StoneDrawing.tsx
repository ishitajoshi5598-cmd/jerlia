import { stonePaths, type StoneSize } from "../../lib/stoneGeometry";

type Props = {
  shape: string;
  /** Real size in millimetres: it sets the proportions and the scale. */
  size: StoneSize;
  /** CSS pixels per millimetre: a number, or a variable such as "var(--mm)". */
  pxPerMm?: number | string;
  /** Only the table and its spokes, for drawings under about 40 px. */
  simple?: boolean;
  className?: string;
};

/**
 * One stone drawn face up from its real measurements. Drawings that share a
 * `pxPerMm` are true to each other, so a customer can compare them by eye.
 */
export function StoneDrawing({ shape, size, pxPerMm, simple = false, className = "" }: Props) {
  const paths = stonePaths(shape, size, simple);
  const pad = 0.12;
  const width = size.width + pad * 2;
  const height = size.length + pad * 2;
  return (
    <svg
      viewBox={`${(-width / 2).toFixed(3)} ${(-height / 2).toFixed(3)} ${width.toFixed(3)} ${height.toFixed(3)}`}
      style={
        pxPerMm
          ? {
              width: `calc(${width.toFixed(3)}px * ${pxPerMm})`,
              height: `calc(${height.toFixed(3)}px * ${pxPerMm})`,
            }
          : undefined
      }
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`${pxPerMm ? "shrink-0" : ""} ${className}`}
    >
      <path d={paths.facets} strokeWidth={0.75} vectorEffect="non-scaling-stroke" opacity={0.6} />
      <path d={paths.outline} strokeWidth={1.25} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
