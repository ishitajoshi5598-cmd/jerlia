import {
  STONE_CARATS,
  STONE_CLARITIES,
  STONE_COLOURS,
  STONE_SHAPES,
  isStoneType,
  type StonePrice,
  type StoneType,
} from "./stones.ts";

export type StoneSort = "price-asc" | "price-desc" | "carat-desc";
export type StoneFilter = {
  type: StoneType;
  shape: string;
  /** Empty means every grade. */
  colours: string[];
  clarities: string[];
  caratMin: string | null;
  caratMax: string | null;
  /** Whole dollars. */
  budgetMin: number | null;
  budgetMax: number | null;
  sort: StoneSort;
};

export const STONE_SORTS: { value: StoneSort; label: string }[] = [
  { value: "price-asc", label: "Price, low to high" },
  { value: "price-desc", label: "Price, high to low" },
  { value: "carat-desc", label: "Largest first" },
];

const known = (list: string[], text: string | null) =>
  (text ?? "").split(",").filter((value) => list.includes(value));

/** Filters from the address; anything unknown is left out. */
export function readStoneFilter(
  params: URLSearchParams,
  start: { type: StoneType; shape: string },
): StoneFilter {
  const type = params.get("type");
  const shape = params.get("shape") ?? "";
  const carat = (key: string) => known(STONE_CARATS, params.get(key))[0] ?? null;
  const dollars = (key: string) => {
    const text = params.get(key) ?? "";
    return /^\d{1,7}$/.test(text) ? Number(text) : null;
  };
  return {
    type: isStoneType(type) ? type : start.type,
    shape: STONE_SHAPES.includes(shape) ? shape : start.shape,
    colours: known(
      STONE_COLOURS.map((grade) => grade.value),
      params.get("colour"),
    ),
    clarities: known(
      STONE_CLARITIES.map((grade) => grade.value),
      params.get("clarity"),
    ),
    caratMin: carat("from"),
    caratMax: carat("to"),
    budgetMin: dollars("min"),
    budgetMax: dollars("max"),
    sort: STONE_SORTS.find((sort) => sort.value === params.get("sort"))?.value ?? "price-asc",
  };
}

/** The stones on the price list that match, in the order asked for. */
export function filterStones(
  prices: StonePrice[],
  filter: StoneFilter,
  carats: string[] = STONE_CARATS,
): StonePrice[] {
  const weight = (carat: string) => STONE_CARATS.indexOf(carat);
  const graded = filter.type !== "MOISSANITE";
  const picked = (list: string[], value: string) =>
    !graded || list.length === 0 || list.includes(value);
  return prices
    .filter(
      (row) =>
        row.type === filter.type &&
        carats.includes(row.carat) &&
        picked(filter.colours, row.colour) &&
        picked(filter.clarities, row.clarity) &&
        (!filter.caratMin || weight(row.carat) >= weight(filter.caratMin)) &&
        (!filter.caratMax || weight(row.carat) <= weight(filter.caratMax)) &&
        (filter.budgetMin === null || row.priceCents >= filter.budgetMin * 100) &&
        (filter.budgetMax === null || row.priceCents <= filter.budgetMax * 100),
    )
    .sort((a, b) =>
      filter.sort === "price-desc"
        ? b.priceCents - a.priceCents
        : filter.sort === "carat-desc"
          ? weight(b.carat) - weight(a.carat) || a.priceCents - b.priceCents
          : a.priceCents - b.priceCents,
    );
}
