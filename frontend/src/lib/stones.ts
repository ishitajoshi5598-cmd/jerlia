import { API_BASE } from "./apiBase.ts";
import { labelForShape } from "./catalog.ts";

export type StoneType = "LAB_DIAMOND" | "NATURAL_DIAMOND" | "MOISSANITE";
export type StoneGrade = { type: StoneType; carat: string; colour: string; clarity: string };
export type StonePrice = StoneGrade & { priceCents: number };
export type ChosenStone = StoneGrade & { shape: string };

export const STONE_TYPES: { value: StoneType; label: string; plural: string; note: string }[] = [
  {
    value: "LAB_DIAMOND",
    label: "Lab diamond",
    plural: "Lab diamonds",
    note: "A real diamond, grown in a laboratory",
  },
  {
    value: "NATURAL_DIAMOND",
    label: "Natural diamond",
    plural: "Natural diamonds",
    note: "A diamond formed in the earth and mined",
  },
  {
    value: "MOISSANITE",
    label: "Moissanite",
    plural: "Moissanite",
    note: "A different gemstone that looks close to diamond",
  },
];
export const STONE_CARATS = ["1ct", "1.5ct", "2ct", "2.5ct", "3ct", "3.5ct", "4ct"];
export const STONE_COLOURS = [
  { value: "D-F", note: "Colourless. The rarest and whitest grades." },
  { value: "G-H", note: "Near colourless. Looks white once it is set." },
  { value: "I-J", note: "Near colourless with a little warmth, which suits yellow and rose gold." },
];
export const STONE_CLARITIES = [
  { value: "VVS", note: "Marks are very hard to find, even at 10 times magnification." },
  { value: "VS", note: "Small marks that show only under magnification." },
  { value: "SI", note: "Marks are easy to see under magnification, and sometimes by eye." },
];
export const STONE_SHAPES = [
  "ROUND",
  "OVAL",
  "PEAR",
  "EMERALD",
  "RADIANT",
  "MARQUISE",
  "CUSHION",
  "ELONGATED_CUSHION",
  "ELONGATED_HEXAGON",
  "PRINCESS",
  "ASSCHER",
];

export function isStoneType(value: unknown): value is StoneType {
  return STONE_TYPES.some((type) => type.value === value);
}

export function stoneTypeLabel(type: StoneType): string {
  return STONE_TYPES.find((entry) => entry.value === type)?.label ?? type;
}

/** A stone from storage or a link, or null when any part of it is unknown. */
export function readStone(value: unknown): ChosenStone | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (!isStoneType(raw.type)) return null;
  if (!STONE_SHAPES.includes(raw.shape as string) || !STONE_CARATS.includes(raw.carat as string)) {
    return null;
  }
  const graded = raw.type !== "MOISSANITE";
  const colour = graded ? raw.colour : "";
  const clarity = graded ? raw.clarity : "";
  if (
    graded &&
    (!STONE_COLOURS.some((grade) => grade.value === colour) ||
      !STONE_CLARITIES.some((grade) => grade.value === clarity))
  ) {
    return null;
  }
  return {
    type: raw.type,
    shape: raw.shape as string,
    carat: raw.carat as string,
    colour: colour as string,
    clarity: clarity as string,
  };
}

export function priceOfStone(prices: StonePrice[], stone: StoneGrade): number | null {
  const row = prices.find(
    (price) =>
      price.type === stone.type &&
      price.carat === stone.carat &&
      price.colour === stone.colour &&
      price.clarity === stone.clarity,
  );
  return row?.priceCents ?? null;
}

/** The stone on sale closest to the wish: same type, then weight, colour and clarity. */
export function closestStone(
  prices: StonePrice[],
  wish: StoneGrade,
  carats: string[] = STONE_CARATS,
): StoneGrade | null {
  const order = (list: string[], value: string) => Math.max(0, list.indexOf(value));
  const colours = STONE_COLOURS.map((grade) => grade.value);
  const clarities = STONE_CLARITIES.map((grade) => grade.value);
  const distance = (row: StoneGrade) =>
    Math.abs(order(STONE_CARATS, row.carat) - order(STONE_CARATS, wish.carat)) * 100 +
    Math.abs(order(colours, row.colour) - order(colours, wish.colour)) * 10 +
    Math.abs(order(clarities, row.clarity) - order(clarities, wish.clarity));
  const best = prices
    .filter((row) => row.type === wish.type && carats.includes(row.carat))
    .sort((a, b) => distance(a) - distance(b))[0];
  if (!best) return null;
  return { type: best.type, carat: best.carat, colour: best.colour, clarity: best.clarity };
}

/** "1.5ct oval lab diamond" */
export function stoneName(stone: ChosenStone): string {
  const size = stone.type === "MOISSANITE" ? " size" : "";
  return `${stone.carat}${size} ${labelForShape(stone.shape).toLowerCase()} ${stoneTypeLabel(stone.type).toLowerCase()}`;
}

/** "G-H colour, VS clarity"; moissanite is not graded like a diamond. */
export function stoneGradeText(stone: StoneGrade): string {
  return stone.colour ? `${stone.colour} colour, ${stone.clarity} clarity` : "";
}

/** "1.5 carat D-F VS oval lab diamond" */
export function stoneTitle(stone: ChosenStone): string {
  const weight = `${parseFloat(stone.carat)} carat${stone.type === "MOISSANITE" ? " size" : ""}`;
  return [
    weight,
    stone.colour,
    stone.clarity,
    labelForShape(stone.shape).toLowerCase(),
    stoneTypeLabel(stone.type).toLowerCase(),
  ]
    .filter(Boolean)
    .join(" ");
}

/** The stone's own page. */
export function stoneHref(stone: ChosenStone): string {
  const { type, shape, carat, colour, clarity } = stone;
  const query = new URLSearchParams({ type, shape, carat });
  if (colour) query.set("colour", colour);
  if (clarity) query.set("clarity", clarity);
  return `/build/stone/view?${query}`;
}

let cached: Promise<StonePrice[]> | null = null;

export function fetchStonePrices(): Promise<StonePrice[]> {
  cached ??= fetch(`${API_BASE}/api/stones`)
    .then(async (res) => {
      if (!res.ok) throw new Error("Unable to load the stones.");
      return ((await res.json()) as { prices: StonePrice[] }).prices;
    })
    .catch((err: unknown) => {
      cached = null;
      throw err;
    });
  return cached;
}

/** The cheapest stone of one type and weight, or null when there is none. */
export function lowestStoneCents(
  prices: StonePrice[] | null,
  type: StoneType,
  carat: string | undefined,
): number | null {
  const cents = (prices ?? [])
    .filter((row) => row.type === type && row.carat === carat)
    .map((row) => row.priceCents);
  return cents.length > 0 ? Math.min(...cents) : null;
}

/** The stone list, already narrowed to the cut and weight the customer picked. */
export function stoneListHref(wish: {
  type?: StoneType;
  shape?: string | null;
  carat?: string | null;
}): string {
  const query = new URLSearchParams();
  if (wish.type) query.set("type", wish.type);
  if (wish.shape) query.set("shape", wish.shape);
  if (wish.carat && STONE_CARATS.includes(wish.carat)) {
    query.set("from", wish.carat);
    query.set("to", wish.carat);
  }
  const text = query.toString();
  return `/build/stone${text ? `?${text}` : ""}`;
}
