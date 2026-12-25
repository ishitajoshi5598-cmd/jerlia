import { parseCarat, stoneSizeMm } from "../lib/stoneGeometry";
import { stonePicture } from "../lib/stonePictures";

/** Warmer grades look a little warmer beside the others. */
const WARMTH: Record<string, string> = {
  "G-H": "sepia(0.1)",
  "I-J": "sepia(0.26)",
};

/** A loose stone, drawn to scale against the largest one of the same cut. */
export function StonePhoto({
  shape,
  carat,
  colour = "",
  alt = "",
  className = "",
}: {
  shape: string;
  carat: string;
  colour?: string;
  alt?: string;
  className?: string;
}) {
  const size = stoneSizeMm(shape, parseCarat(carat));
  const largest = stoneSizeMm(shape, 4);
  const share = size && largest ? size.length / largest.length : 1;
  return (
    <span
      className={`flex aspect-square h-full w-full items-center justify-center bg-gradient-to-br from-serenity/45 to-mist ${className}`}
    >
      <img
        src={stonePicture(shape)}
        alt={alt}
        width={720}
        height={720}
        loading="lazy"
        decoding="async"
        className="h-auto"
        style={{
          width: `${Math.round(share * 88)}%`,
          filter: `${WARMTH[colour] ?? ""} drop-shadow(0 8px 12px rgb(var(--color-midnight) / 0.22))`,
        }}
      />
    </span>
  );
}
