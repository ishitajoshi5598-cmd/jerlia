/**
 * Aaveri's own computer-made pictures: every cut as a loose stone, and on a
 * plain claw setting in each metal. They illustrate a choice; they are not
 * photographs of one particular stone or ring.
 */
const file = (shape: string) => shape.toLowerCase().replace(/_/g, "-");
const PICTURED_CARATS = [1, 2, 3, 4];
const TINTS: Record<string, string> = { YELLOW_GOLD: "yellow", ROSE_GOLD: "rose" };

export function stonePicture(shape: string): string {
  return `/images/stones/${file(shape)}.webp`;
}

/**
 * Our ring pictures show a plain band with claws. A halo, side stones or a rim
 * would look like a different ring, so only solitaires may use them.
 */
export function pictureFitsStyle(style: string): boolean {
  return style === "SOLITAIRE";
}

/** The closest picture we have, with the weight that is really in it. */
export function ringPicture(
  shape: string,
  metal: string | null,
  carat = 2,
): { url: string; carat: number } {
  const shown = PICTURED_CARATS.reduce((best, weight) =>
    Math.abs(weight - carat) < Math.abs(best - carat) ? weight : best,
  );
  const tint = TINTS[metal ?? "YELLOW_GOLD"] ?? "white";
  return { url: `/images/builder/${file(shape)}-${tint}-${shown}.webp`, carat: shown };
}
