import type { Prisma } from "@prisma/client";
import { ENGRAVING_MAX_LENGTH, isValidEngravingText } from "./productOptions";
import { productMatchesMetal, type FilterableProductLike } from "./productFilters";

export type BudgetTile = {
  id: string;
  label: string;
  minPriceCents: number | null;
  maxPriceCents: number | null;
};

export type PublicBudgetTile = BudgetTile & {
  count: number;
  href: string;
};

export const DEFAULT_BUDGET_TILES: BudgetTile[] = [
  { id: "under-1500", label: "Under $1,500", minPriceCents: null, maxPriceCents: 150000 },
  { id: "1500-2500", label: "$1,500 – $2,500", minPriceCents: 150000, maxPriceCents: 250000 },
  { id: "2500-plus", label: "$2,500 & above", minPriceCents: 250000, maxPriceCents: null },
];

export type GiftGuideLink = {
  id: string;
  title: string;
  text: string;
  url: string;
};

export const DEFAULT_GIFT_GUIDE_LINKS: GiftGuideLink[] = [
  {
    id: "proposal",
    title: "The proposal",
    text: "A ring for the question you have been waiting to ask.",
    url: "/rings?style=SOLITAIRE",
  },
  {
    id: "anniversary",
    title: "An anniversary",
    text: "Mark the years with something made to be kept.",
    url: "/rings?stone=DIAMOND",
  },
  {
    id: "just-because",
    title: "Just because",
    text: "For the days that deserve a little more sparkle.",
    url: "/rings?style=HALO",
  },
];

export const BUILDER_CARAT_OPTIONS = ["1ct", "1.5ct", "2ct", "2.5ct", "3ct", "3.5ct", "4ct"] as const;
export type BuilderCarat = (typeof BUILDER_CARAT_OPTIONS)[number];
export const BUILDER_METAL_OPTIONS = ["YELLOW_GOLD", "WHITE_GOLD", "ROSE_GOLD"] as const;
export type BuilderMetal = (typeof BUILDER_METAL_OPTIONS)[number];

/** Shape + metal filter the ring listing and carry the chosen carat through to ring pages. */
export function buildBuilderHref(shape: string, metal: string, carat: string): string {
  const query = new URLSearchParams();
  query.set("shape", shape);
  query.set("metal", metal);
  if (carat) query.set("carat", carat);
  return `/rings?${query.toString()}`;
}

export const BUILDER_SHAPE_ORDER = [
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
  "TOI_ET_MOI",
] as const;

const ID_PATTERN = /^[A-Za-z0-9_-]+$/;
const LINK_URL_PATTERN = /^(?:\/(?!\/)[^\s]*|https:\/\/[^\s]+)$/;
const MAX_PRICE_CENTS = 10_000_000_000;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function cloneDefaultBudgetTiles(): BudgetTile[] {
  return DEFAULT_BUDGET_TILES.map((tile) => ({ ...tile }));
}

function cloneDefaultGiftGuideLinks(): GiftGuideLink[] {
  return DEFAULT_GIFT_GUIDE_LINKS.map((link) => ({ ...link }));
}

function isValidPriceBound(value: unknown, allowZero: boolean): value is number | null {
  if (value === null) return true;
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value <= MAX_PRICE_CENTS &&
    (allowZero ? value >= 0 : value >= 1)
  );
}

/**
 * Accepts stored/admin budget tile definitions. Invalid stored data falls back
 * to the three defaults so the home page can always render safely.
 * `maxPriceCents` is an exclusive upper bound so tiles do not overlap.
 */
export function parseBudgetTiles(value: Prisma.JsonValue | unknown): BudgetTile[] {
  if (!Array.isArray(value) || value.length !== DEFAULT_BUDGET_TILES.length) {
    return cloneDefaultBudgetTiles();
  }
  const parsed: BudgetTile[] = [];
  const seen = new Set<string>();

  for (const item of value) {
    const record = asRecord(item);
    if (!record) return cloneDefaultBudgetTiles();
    const id = typeof record.id === "string" ? record.id.trim() : "";
    const label = typeof record.label === "string" ? record.label.trim() : "";
    const minPriceCents = record.minPriceCents;
    const maxPriceCents = record.maxPriceCents;
    if (!id || id.length > 64 || !ID_PATTERN.test(id) || seen.has(id)) {
      return cloneDefaultBudgetTiles();
    }
    if (!label || label.length > 60) return cloneDefaultBudgetTiles();
    if (!isValidPriceBound(minPriceCents, true) || !isValidPriceBound(maxPriceCents, false)) {
      return cloneDefaultBudgetTiles();
    }
    if (minPriceCents === null && maxPriceCents === null) return cloneDefaultBudgetTiles();
    if (minPriceCents !== null && maxPriceCents !== null && minPriceCents >= maxPriceCents) {
      return cloneDefaultBudgetTiles();
    }
    seen.add(id);
    parsed.push({ id, label, minPriceCents, maxPriceCents });
  }

  return parsed;
}

/** Existing /api/products price filters are inclusive; home links use the
 * dollar-valued minPrice/maxPrice query params that the rings page reads, so an
 * exclusive upper bound becomes maxPrice = (upper - 1 cent) in dollars. */
function formatCentsAsDollarQuery(cents: number): string {
  const whole = Math.floor(cents / 100);
  const fraction = cents % 100;
  if (fraction === 0) return String(whole);
  return `${whole}.${String(fraction).padStart(2, "0")}`;
}

export function buildBudgetTileHref(tile: BudgetTile): string {
  const query = new URLSearchParams();
  if (tile.minPriceCents !== null) {
    query.set("minPrice", formatCentsAsDollarQuery(tile.minPriceCents));
  }
  if (tile.maxPriceCents !== null) {
    query.set("maxPrice", formatCentsAsDollarQuery(tile.maxPriceCents - 1));
  }
  const search = query.toString();
  return search ? `/rings?${search}` : "/rings";
}

export function budgetTileMatches(tile: BudgetTile, basePriceCents: number): boolean {
  if (tile.minPriceCents !== null && basePriceCents < tile.minPriceCents) return false;
  if (tile.maxPriceCents !== null && basePriceCents >= tile.maxPriceCents) return false;
  return true;
}

/** Counts active-ring prices per tile and omits tiles that would show 0 rings. */
export function resolveBudgetTiles(tiles: BudgetTile[], activePricesCents: number[]): PublicBudgetTile[] {
  return tiles
    .map((tile) => ({
      ...tile,
      count: activePricesCents.filter((price) => budgetTileMatches(tile, price)).length,
      href: buildBudgetTileHref(tile),
    }))
    .filter((tile) => tile.count > 0);
}

/** Only shapes that have at least one active product, in canonical order. */
export function resolveBuilderShapes(activeShapes: Array<string | null>): string[] {
  const available = new Set(activeShapes.filter((shape): shape is string => Boolean(shape)));
  return BUILDER_SHAPE_ORDER.filter((shape) => available.has(shape));
}

export type PublicNavCount = {
  value: string;
  count: number;
  href: string;
};

export type PublicMenuCounts = {
  all: number;
  newArrivals: number;
  madeToOrder: number;
  readyToShip: number;
  styles: PublicNavCount[];
  metals: PublicNavCount[];
};

export const MENU_STYLE_ORDER = ["SOLITAIRE", "HALO", "THREE_STONE", "SIDE_STONES", "BEZEL", "TWO_STONE", "VINTAGE", "BAND", "STACKABLE"] as const;
export const MENU_METAL_ORDER = ["YELLOW_GOLD", "WHITE_GOLD", "ROSE_GOLD"] as const;

export type MenuProductInput = FilterableProductLike & {
  style: string;
  madeToOrder: boolean;
};

/**
 * Header mega-menu counts for all active rings. Metal counts use the same
 * rule as /api/products?metal= (primary metal OR enabled METAL_COLOUR option).
 */
export function resolveMenuCounts(products: MenuProductInput[]): PublicMenuCounts {
  return {
    all: products.length,
    newArrivals: products.length,
    madeToOrder: products.filter((product) => product.madeToOrder).length,
    readyToShip: products.filter((product) => !product.madeToOrder).length,
    styles: MENU_STYLE_ORDER.map((style) => ({
      value: style,
      count: products.filter((product) => product.style === style).length,
      href: `/rings?style=${style}`,
    })).filter((item) => item.count > 0),
    metals: MENU_METAL_ORDER.map((metal) => ({
      value: metal,
      count: products.filter((product) => productMatchesMetal(product, metal)).length,
      href: `/rings?metal=${metal}`,
    })).filter((item) => item.count > 0),
  };
}

export type PublicShapeCount = {
  value: string;
  count: number;
  href: string;
};

/** Shapes with active rings, in canonical order, with their active ring counts. */
export function resolveShapeCounts(activeShapes: Array<string | null>): PublicShapeCount[] {
  const counts = new Map<string, number>();
  for (const shape of activeShapes) {
    if (!shape) continue;
    counts.set(shape, (counts.get(shape) ?? 0) + 1);
  }
  return BUILDER_SHAPE_ORDER.filter((shape) => (counts.get(shape) ?? 0) > 0).map((shape) => ({
    value: shape,
    count: counts.get(shape) ?? 0,
    href: `/rings?shape=${shape}`,
  }));
}

export function parseGiftGuideLinks(value: Prisma.JsonValue | unknown): GiftGuideLink[] {
  if (!Array.isArray(value) || value.length !== DEFAULT_GIFT_GUIDE_LINKS.length) {
    return cloneDefaultGiftGuideLinks();
  }
  const parsed: GiftGuideLink[] = [];
  const seen = new Set<string>();

  for (const item of value) {
    const record = asRecord(item);
    if (!record) return cloneDefaultGiftGuideLinks();
    const id = typeof record.id === "string" ? record.id.trim() : "";
    const title = typeof record.title === "string" ? record.title.trim() : "";
    const text = typeof record.text === "string" ? record.text.trim() : "";
    const url = typeof record.url === "string" ? record.url.trim() : "";
    if (!id || id.length > 64 || !ID_PATTERN.test(id) || seen.has(id)) {
      return cloneDefaultGiftGuideLinks();
    }
    if (!title || title.length > 60 || !text || text.length > 160) {
      return cloneDefaultGiftGuideLinks();
    }
    if (!url || url.length > 300 || !LINK_URL_PATTERN.test(url)) {
      return cloneDefaultGiftGuideLinks();
    }
    seen.add(id);
    parsed.push({ id, title, text, url });
  }

  return parsed;
}

export type EngravingValidation = {
  normalized: string | null;
  valid: boolean;
  remaining: number;
  error: string | null;
};

/** Mirrors the storefront ring-page engraving rules for live home previews. */
export function validateEngravingInput(raw: string): EngravingValidation {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { normalized: null, valid: true, remaining: ENGRAVING_MAX_LENGTH, error: null };
  }
  if (!isValidEngravingText(trimmed)) {
    return {
      normalized: null,
      valid: false,
      remaining: Math.max(0, ENGRAVING_MAX_LENGTH - raw.length),
      error: `Use up to ${ENGRAVING_MAX_LENGTH} letters, numbers, spaces or basic punctuation marks.`,
    };
  }
  return {
    normalized: trimmed,
    valid: true,
    remaining: Math.max(0, ENGRAVING_MAX_LENGTH - raw.length),
    error: null,
  };
}
