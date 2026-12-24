import { useId } from "react";

/** One picture of a plain band for each metal colour, with ink that suits it. */
const BANDS: Record<string, { image: string; ink: string }> = {
  YELLOW_GOLD: { image: "yellow", ink: "rgb(62 42 10)" },
  ROSE_GOLD: { image: "rose", ink: "rgb(74 32 22)" },
  WHITE_GOLD: { image: "white", ink: "rgb(38 41 48)" },
  PLATINUM: { image: "white", ink: "rgb(38 41 48)" },
  SILVER: { image: "white", ink: "rgb(38 41 48)" },
};

/** The customer's words on the inside of a band, following its curve. */
export function EngravingPreview({ text, metal }: { text: string; metal: string }) {
  const path = useId();
  const band = BANDS[metal] ?? BANDS.YELLOW_GOLD;
  const words = text || "Your words";
  // Long messages get smaller letters, as they would at the bench.
  const fontSize = Math.min(100, 900 / (words.length * 0.55));
  const line = { fontSize, textAnchor: "middle" as const, dy: fontSize * 0.32 };
  return (
    <figure className="mt-3 lg:mb-3">
      <svg
        viewBox="0 0 1200 675"
        className="block h-auto w-full bg-paper"
        role="img"
        aria-label={
          text ? `Preview: ${text} engraved inside the band` : "The inside of a ring band"
        }
      >
        <image href={`/images/engraving/band-${band.image}.webp`} width="1200" height="675" />
        <path id={path} d="M150 246A480 336 0 0 0 1050 246" fill="none" />
        <g className="font-accent" opacity={text ? 1 : 0.45}>
          <text {...line} fill="white" fillOpacity={0.5} transform="translate(1.5 2.5)">
            <textPath href={`#${path}`} startOffset="50%">
              {words}
            </textPath>
          </text>
          <text {...line} fill={band.ink} fillOpacity={0.88}>
            <textPath href={`#${path}`} startOffset="50%">
              {words}
            </textPath>
          </text>
        </g>
      </svg>
      <figcaption className="mt-2 text-[13px] leading-5 text-stone">
        Illustration on a plain band. The size of the letters depends on your ring.
      </figcaption>
    </figure>
  );
}
