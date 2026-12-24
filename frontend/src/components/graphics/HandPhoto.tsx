import { useId, useState } from "react";
import type { StoneSize } from "../../lib/stoneGeometry";

type Props = {
  shape: string;
  stone: StoneSize;
  /** Inside diameter of the ring, which is also the width of the finger. */
  inside: number;
  metal: string;
  /** Real size on a screen that has been measured; otherwise it fills its box. */
  pxPerMm?: number | null;
  label: string;
};

/** The photo in its own pixels, and where the ring sits on it. */
const PHOTO = { width: 760, height: 860 };
const FINGER = { x: 277, y: 540, width: 125, tilt: 2 };
const BAND_MM = 2;

/** How much larger each stone picture is than the stone, to fit its claws. */
const FRAME: Record<string, number> = {
  ROUND: 1.2797,
  OVAL: 1.2262,
  PEAR: 1.2117,
  EMERALD: 1.2588,
  RADIANT: 1.2712,
  MARQUISE: 1.1728,
  CUSHION: 1.3053,
  ELONGATED_CUSHION: 1.2718,
  ELONGATED_HEXAGON: 1.2471,
  PRINCESS: 1.3266,
  ASSCHER: 1.3134,
};

type Tint = { file: string; stops: [string, string, string, string] };
const YELLOW: Tint = { file: "yellow", stops: ["#8a6430", "#f6dfa6", "#cf9f55", "#7a5526"] };
const WHITE: Tint = { file: "white", stops: ["#77777a", "#f7f6f4", "#bdbcbb", "#68686b"] };
const ROSE: Tint = { file: "rose", stops: ["#8f5442", "#fbd3bf", "#d1937b", "#7d4636"] };
const TINTS: Record<string, Tint> = {
  YELLOW_GOLD: YELLOW,
  ROSE_GOLD: ROSE,
  WHITE_GOLD: WHITE,
  PLATINUM: WHITE,
  SILVER: WHITE,
};

export function hasHandPhoto(shape: string, stone: string): boolean {
  return stone === "DIAMOND" && shape in FRAME;
}

/** The chosen ring on a photographed hand, with stone and band to scale. */
export function HandPhoto({ shape, stone, inside, metal, pxPerMm, label }: Props) {
  const id = useId();
  const [handReady, setHandReady] = useState(false);
  const [stoneReady, setStoneReady] = useState(false);
  const tint = TINTS[metal] ?? YELLOW;
  const mm = FINGER.width / inside; // Photo pixels in one millimetre.
  const reach = FINGER.width / 2 + 1.5;
  const half = (BAND_MM * mm) / 2;
  const bow = 5;
  const band = `M${-reach} ${bow - half}Q0 ${-bow - half} ${reach} ${bow - half}V${bow + half}Q0 ${-bow + half} ${-reach} ${bow + half}Z`;
  const picture = stone.length * FRAME[shape] * mm;
  const width = pxPerMm ? (PHOTO.width / mm) * pxPerMm : undefined;
  return (
    <svg
      viewBox={`0 0 ${PHOTO.width} ${PHOTO.height}`}
      width={width}
      height={width ? (width * PHOTO.height) / PHOTO.width : undefined}
      className={`shrink-0 ${pxPerMm ? "" : "h-auto w-full max-w-[600px]"}`}
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.08" stopColor={tint.stops[0]} />
          <stop offset="0.36" stopColor={tint.stops[1]} />
          <stop offset="0.66" stopColor={tint.stops[2]} />
          <stop offset="1" stopColor={tint.stops[3]} />
        </linearGradient>
        <linearGradient id={`${id}-round`}>
          <stop offset="0" stopColor="#2a1408" stopOpacity="0.5" />
          <stop offset="0.2" stopColor="#2a1408" stopOpacity="0" />
          <stop offset="0.7" stopColor="#2a1408" stopOpacity="0.08" />
          <stop offset="1" stopColor="#2a1408" stopOpacity="0.62" />
        </linearGradient>
        <filter id={`${id}-soft`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
        <clipPath id={`${id}-finger`}>
          <rect x={-FINGER.width / 2} y="-150" width={FINGER.width} height="300" />
        </clipPath>
      </defs>
      <image
        href="/images/hand/hand.webp"
        width={PHOTO.width}
        height={PHOTO.height}
        onLoad={() => setHandReady(true)}
      />
      {/* Held back until every picture is in, so no band shows without its stone. */}
      <g
        transform={`translate(${FINGER.x} ${FINGER.y}) rotate(${FINGER.tilt})`}
        opacity={handReady && stoneReady ? 1 : 0}
      >
        <g clipPath={`url(#${id}-finger)`} fill="#4a2413">
          <path d={band} transform="translate(2 6)" opacity="0.5" filter={`url(#${id}-soft)`} />
          <ellipse
            cx="5"
            cy="7"
            rx={(stone.width * mm) / 2}
            ry={(stone.length * mm) / 2}
            opacity="0.55"
            filter={`url(#${id}-soft)`}
          />
        </g>
        <path d={band} fill={`url(#${id}-metal)`} />
        <path d={band} fill={`url(#${id}-round)`} />
        <image
          href={`/images/hand/${shape.toLowerCase().replace(/_/g, "-")}-${tint.file}.webp`}
          x={-picture / 2}
          y={-picture / 2}
          width={picture}
          height={picture}
          onLoad={() => setStoneReady(true)}
        />
      </g>
    </svg>
  );
}
