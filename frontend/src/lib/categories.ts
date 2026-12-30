/**
 * One place for every per-category rule on the shop side. Mirrors
 * backend/src/lib/categories.ts so the storefront and admin agree with the API.
 *
 * Product variants keep the historic `ringSize` field: for necklaces it holds
 * the chain length in inches ("16".."24"), for earrings the single "ONE_SIZE".
 */
export const CATEGORY_SLUGS = ["rings", "wedding-rings", "necklaces", "earrings", "bracelets"] as const;
export type CategorySlug = (typeof CATEGORY_SLUGS)[number];
export type CategorySizeType = "RING" | "CHAIN_LENGTH" | "NONE";

export const CHAIN_LENGTHS = ["16", "18", "20", "22", "24"] as const;
export const ONE_SIZE = "ONE_SIZE";

export type CategoryRules = {
  slug: CategorySlug;
  name: string;
  path: string;
  sizeType: CategorySizeType;
  /** Capitalised label for order lines, facts and emails. */
  sizeLabel: string | null;
  /** Lowercase wording for prose. */
  sizeNoun: string | null;
  allowedStyles: readonly string[];
  canConfirmSizeLater: boolean;
  usesRingSize: boolean;
  requiresVariantChoice: boolean;
  allowsSetting: boolean;
  allowsEngraving: boolean;
  allowsStoneBuilder: boolean;
  emptyMessage: string;
  /** Singular noun used in headings, counts and empty states. */
  itemNoun: string;
  itemNounPlural: string;
  /** Short line under the category heading. */
  intro: string;
  /** Accessible label for the style row. */
  styleRowLabel: string;
};

export const CATEGORY_RULES: Record<CategorySlug, CategoryRules> = {
  rings: {
    slug: "rings",
    name: "Rings",
    path: "/rings",
    sizeType: "RING",
    sizeLabel: "Ring size",
    sizeNoun: "ring size",
    allowedStyles: [
      "SOLITAIRE",
      "HALO",
      "THREE_STONE",
      "SIDE_STONES",
      "BEZEL",
      "TWO_STONE",
      "VINTAGE",
      "BAND",
      "STACKABLE",
    ],
    canConfirmSizeLater: true,
    usesRingSize: true,
    requiresVariantChoice: false,
    allowsSetting: true,
    allowsEngraving: true,
    allowsStoneBuilder: true,
    emptyMessage: "Our first rings are on their way.",
    itemNoun: "ring",
    itemNounPlural: "rings",
    intro: "Rings in gold, platinum and silver with diamonds and coloured stones.",
    styleRowLabel: "Ring style",
  },
  "wedding-rings": {
    slug: "wedding-rings",
    name: "Wedding rings",
    path: "/wedding-rings",
    sizeType: "RING",
    sizeLabel: "Ring size",
    sizeNoun: "ring size",
    allowedStyles: ["BAND", "VINTAGE", "STACKABLE", "HALO"],
    canConfirmSizeLater: true,
    usesRingSize: true,
    requiresVariantChoice: false,
    allowsSetting: false,
    allowsEngraving: true,
    allowsStoneBuilder: false,
    emptyMessage: "Our first wedding rings are on their way.",
    itemNoun: "wedding ring",
    itemNounPlural: "wedding rings",
    intro: "Wedding bands in gold, platinum and silver, made to order in your size.",
    styleRowLabel: "Wedding ring style",
  },
  necklaces: {
    slug: "necklaces",
    name: "Necklaces",
    path: "/necklaces",
    sizeType: "CHAIN_LENGTH",
    sizeLabel: "Chain length",
    sizeNoun: "chain length",
    allowedStyles: ["PENDANT", "CHAIN", "TENNIS"],
    canConfirmSizeLater: false,
    usesRingSize: false,
    requiresVariantChoice: true,
    allowsSetting: false,
    allowsEngraving: false,
    allowsStoneBuilder: false,
    emptyMessage: "Our first necklaces are on their way.",
    itemNoun: "necklace",
    itemNounPlural: "necklaces",
    intro: "Pendants, chains and tennis necklaces in gold, platinum and silver.",
    styleRowLabel: "Necklace style",
  },
  earrings: {
    slug: "earrings",
    name: "Earrings",
    path: "/earrings",
    sizeType: "NONE",
    sizeLabel: null,
    sizeNoun: null,
    allowedStyles: ["STUD", "HOOP", "HUGGIE", "DROP"],
    canConfirmSizeLater: false,
    usesRingSize: false,
    requiresVariantChoice: false,
    allowsSetting: false,
    allowsEngraving: false,
    allowsStoneBuilder: false,
    emptyMessage: "Our first earrings are on their way.",
    itemNoun: "earring",
    itemNounPlural: "earrings",
    intro: "Studs, hoops, huggies and drops in gold, platinum and silver.",
    styleRowLabel: "Earring style",
  },
  bracelets: {
    slug: "bracelets",
    name: "Bracelets",
    path: "/bracelets",
    sizeType: "NONE",
    sizeLabel: null,
    sizeNoun: null,
    allowedStyles: ["CHAIN", "TENNIS"],
    canConfirmSizeLater: false,
    usesRingSize: false,
    requiresVariantChoice: false,
    allowsSetting: false,
    allowsEngraving: false,
    allowsStoneBuilder: false,
    emptyMessage: "Our first bracelets are on their way.",
    itemNoun: "bracelet",
    itemNounPlural: "bracelets",
    intro: "Chain and tennis bracelets in gold, platinum and silver.",
    styleRowLabel: "Bracelet style",
  },
};

export function isCategorySlug(value: unknown): value is CategorySlug {
  return typeof value === "string" && (CATEGORY_SLUGS as readonly string[]).includes(value);
}

export function categoryRules(slug: unknown): CategoryRules {
  return isCategorySlug(slug) ? CATEGORY_RULES[slug] : CATEGORY_RULES.rings;
}

export function categoryPath(slug: CategorySlug): string {
  return CATEGORY_RULES[slug].path;
}

/** The one helper for a product's storefront URL, on its own category path. */
export function productPath(
  product: { slug: string; category?: { slug?: string | null } | null },
): string;
export function productPath(categorySlug: string | null | undefined, productSlug: string): string;
export function productPath(
  first: string | null | undefined | { slug: string; category?: { slug?: string | null } | null },
  second?: string,
): string {
  if (typeof first === "string" || first == null) {
    const category = isCategorySlug(first) ? first : "rings";
    return `${CATEGORY_RULES[category].path}/${encodeURIComponent(second ?? "")}`;
  }
  const category = isCategorySlug(first.category?.slug) ? first.category!.slug! : "rings";
  return `${CATEGORY_RULES[category as CategorySlug].path}/${encodeURIComponent(first.slug)}`;
}

export function describeSize(
  sizeType: CategorySizeType | string | null | undefined,
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  if (sizeType === "CHAIN_LENGTH") return `Chain length ${value} in`;
  if (sizeType === "RING") return `Ring size ${value}`;
  return null;
}

/** "Chain length 18 in" style label for a product's chosen variant. */
export function sizeTextForProduct(
  sizeType: CategorySizeType | string | null | undefined,
  value: string | null | undefined,
): string | null {
  return describeSize(sizeType, value);
}

export function allowedStyleValues(slug: CategorySlug): readonly string[] {
  return CATEGORY_RULES[slug].allowedStyles;
}

/** Whether a category's product list shows a given filter group. */
export const CATEGORY_FILTERS = {
  rings: ["shape", "metal", "carat", "stone", "availability", "price", "style", "size"],
  "wedding-rings": ["metal", "availability", "price", "style", "size"],
  necklaces: ["metal", "availability", "price", "style", "length"],
  earrings: ["metal", "availability", "price", "style"],
  bracelets: ["metal", "availability", "price", "style"],
} as const satisfies Record<CategorySlug, readonly string[]>;

export function categorySupportsFilter(
  slug: CategorySlug,
  filter: (typeof CATEGORY_FILTERS)[CategorySlug][number] | string,
): boolean {
  return (CATEGORY_FILTERS[slug] as readonly string[]).includes(filter);
}
