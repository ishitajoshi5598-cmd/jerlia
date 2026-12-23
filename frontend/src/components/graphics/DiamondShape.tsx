import type { ReactNode } from "react";

/**
 * Facet drawings for every diamond shape Jerlia sells. Each illustration is
 * a single-weight 1.25px line drawing: girdle, table and facet lines, never a
 * filled silhouette. They share one 64x64 grid so rows and filters line up.
 */

const SVG = {
  viewBox: "0 0 64 64",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.25,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function polar(rx: number, ry: number, degrees: number): [number, number] {
  const radians = (degrees * Math.PI) / 180;
  return [32 + rx * Math.cos(radians), 32 + ry * Math.sin(radians)];
}

/** Facet lines between two ellipses at the given angles. */
function ellipseRays(
  innerRx: number,
  innerRy: number,
  outerRx: number,
  outerRy: number,
  angles: number[]
): ReactNode[] {
  return angles.map((angle) => {
    const [x1, y1] = polar(innerRx, innerRy, angle);
    const [x2, y2] = polar(outerRx, outerRy, angle);
    return (
      <line
        key={angle}
        x1={x1.toFixed(2)}
        y1={y1.toFixed(2)}
        x2={x2.toFixed(2)}
        y2={y2.toFixed(2)}
      />
    );
  });
}

function drawing(shape: string): ReactNode {
  switch (shape) {
    case "ROUND":
      return (
        <>
          <circle cx="32" cy="32" r="22" />
          <circle cx="32" cy="32" r="11.5" />
          {ellipseRays(11.5, 11.5, 22, 22, [0, 45, 90, 135, 180, 225, 270, 315])}
          <circle cx="32" cy="32" r="4.5" />
        </>
      );

    case "OVAL":
      return (
        <>
          <ellipse cx="32" cy="32" rx="15" ry="22" />
          <ellipse cx="32" cy="32" rx="8" ry="13" />
          {ellipseRays(8, 13, 15, 22, [0, 45, 90, 135, 180, 225, 270, 315])}
        </>
      );

    case "PEAR":
      return (
        <>
          <path d="M32 9c5 8 15 15 16 27a16 16 0 0 1-32 0C17 24 27 17 32 9Z" />
          <path d="M32 18c3.5 5 9 10 9 18a9 9 0 0 1-18 0c0-8 5.5-13 9-18Z" />
          <path d="M32 9v9M16 36h6M48 36h-6M32 52v-7M23 45l4-4M41 45l-4-4" />
        </>
      );

    case "EMERALD":
      return (
        <>
          <path d="M26 9h12l17 17v12L38 55H26L9 38V26L26 9Z" />
          <path d="M25 17h14l8 8v14l-8 8H25l-8-8V25l8-8Z" />
          <rect x="25" y="25" width="14" height="14" />
          <path d="M25 17v8M39 17v8M17 25h8M17 39h8M25 47v-8M39 47v-8M47 25h-8M47 39h-8" />
        </>
      );

    case "RADIANT":
      return (
        <>
          <path d="M22 9h20l13 13v20L42 55H22L9 42V22L22 9Z" />
          <path d="M25 17h14l8 8v14l-8 8H25l-8-8V25l8-8Z" />
          {ellipseRays(9.9, 9.9, 15.6, 15.6, [45, 135, 225, 315])}
          <path d="M32 26v12M26 32h12" />
        </>
      );

    case "MARQUISE":
      return (
        <>
          <path d="M32 8c10 10 16 18 16 24s-6 14-16 24c-10-10-16-18-16-24s6-14 16-24Z" />
          <path d="M32 18c6 6 9 11 9 14s-3 8-9 14c-6-6-9-11-9-14s3-8 9-14Z" />
          <path d="M32 8v10M32 56V46M16 32h7M48 32h-7M23 23l4 4M41 23l-4 4M23 41l4-4M41 41l-4-4" />
        </>
      );

    case "CUSHION":
      return (
        <>
          <rect x="10" y="10" width="44" height="44" rx="13" />
          <rect x="21" y="21" width="22" height="22" rx="7" />
          <path d="M21 21l-6-6M43 21l6-6M21 43l-6 6M43 43l6 6M32 21v-8M32 43v8M21 32h-8M43 32h8" />
        </>
      );

    case "ELONGATED_CUSHION":
      return (
        <>
          <rect x="17" y="7" width="30" height="50" rx="11" />
          <rect x="24" y="17" width="16" height="30" rx="6" />
          <path d="M24 17l-4-5M40 17l4-5M24 47l-4 5M40 47l4 5M32 17V9M32 47v8M24 32h-5M40 32h5" />
        </>
      );

    case "ELONGATED_HEXAGON":
      return (
        <>
          <path d="M32 5l15 10v34L32 59 17 49V15L32 5Z" />
          <path d="M32 17l7 6v18l-7 6-7-6V23l7-6Z" />
          <path d="M32 5v12M32 59V47M17 15l8 8M47 15l-8 8M17 49l8-8M47 49l-8-8" />
        </>
      );

    case "PRINCESS":
      return (
        <>
          <rect x="10" y="10" width="44" height="44" />
          <rect x="22" y="22" width="20" height="20" />
          <rect x="28" y="28" width="8" height="8" />
          <path d="M10 10l12 12M54 10L42 22M10 54l12-12M54 54L42 42M32 10v12M32 54v-12M10 32h12M54 32H42" />
        </>
      );

    case "ASSCHER":
      return (
        <>
          <path d="M25 7h14l18 18v14L39 57H25L7 39V25L25 7Z" />
          <path d="M25 14h14l11 11v14L39 50H25L14 39V25l11-11Z" />
          <rect x="23" y="23" width="18" height="18" />
          <rect x="28" y="28" width="8" height="8" />
          <path d="M23 23l-9-9M41 23l9-9M23 41l-9 9M41 41l9 9M32 14V7M32 50v7M14 32H7M50 32h7" />
        </>
      );

    case "TOI_ET_MOI":
      return (
        <>
          <path d="M9 22h18l6 6v13l-6 6H9V22Z" />
          <rect x="14" y="27" width="13" height="15" />
          <ellipse cx="45" cy="34" rx="12" ry="16" />
          <ellipse cx="45" cy="34" rx="6" ry="9" />
          <path d="M27 31l6-3M33 22h18M33 46h18M45 18v10M45 50V40" />
        </>
      );

    default:
      return (
        <>
          <circle cx="32" cy="32" r="20" />
          <circle cx="32" cy="32" r="9" />
        </>
      );
  }
}

export function DiamondShape({
  shape,
  className = "h-8 w-8",
}: {
  shape: string;
  className?: string;
}) {
  return (
    <svg {...SVG} className={className}>
      {drawing(shape)}
    </svg>
  );
}
