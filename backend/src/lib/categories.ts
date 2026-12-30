import { SizeType, Style } from "@prisma/client";
import { prisma } from "./prisma";

/**
 * One place for every per-category rule shared by the API, admin validation,
 * cart/order enforcement, emails and SEO.
 *
 * ProductVariant.ringSize and OrderItem.ringSize keep their historic column
 * names: for Necklaces the value is chain length in inches ("16"..."24"), and
 * for Earrings there is a single variant with the value "ONE_SIZE".
 */
export const CATEGORY_SLUGS = ["rings", "wedding-rings", "necklaces", "earrings", "bracelets"] as const;
export type CategorySlug = (typeof CATEGORY_SLUGS)[number];

export const CHAIN_LENGTHS = ["16", "18", "20", "22", "24"] as const;
export const ONE_SIZE = "ONE_SIZE";

export type CategoryRules = {
  slug: CategorySlug;
  name: string;
  path: string;
  sizeType: SizeType;
  /** Capitalised label for forms, order lines, emails and invoices. */
  sizeLabel: string | null;
  /** Lowercase wording for prose. */
  sizeNoun: string | null;
  allowedStyles: readonly Style[];
  /** Rings and wedding rings may be bought without choosing a size, as today. */
  canConfirmSizeLater: boolean;
  /** Only rings and wedding rings take a ring size or size confirmation. */
  usesRingSize: boolean;
  /** Necklaces require a chain length; earrings need no choice at all. */
  requiresVariantChoice: boolean;
  allowsSetting: boolean;
  allowsEngraving: boolean;
  allowsStoneBuilder: boolean;
  emptyMessage: string;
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
  },
};

export function isCategorySlug(value: unknown): value is CategorySlug {
  return typeof value === "string" && (CATEGORY_SLUGS as readonly string[]).includes(value);
}

export function getCategoryRules(slug: unknown): CategoryRules | undefined {
  return isCategorySlug(slug) ? CATEGORY_RULES[slug] : undefined;
}

export function categoryPath(slug: CategorySlug): string {
  return CATEGORY_RULES[slug].path;
}

export function productPath(slug: CategorySlug, productSlug: string): string {
  return `${CATEGORY_RULES[slug].path}/${productSlug}`;
}

export function rulesForSizeType(sizeType: SizeType): {
  sizeLabel: string | null;
  sizeNoun: string | null;
} {
  if (sizeType === "CHAIN_LENGTH") return { sizeLabel: "Chain length", sizeNoun: "chain length" };
  if (sizeType === "RING") return { sizeLabel: "Ring size", sizeNoun: "ring size" };
  return { sizeLabel: null, sizeNoun: null };
}

/** Human-readable size text for invoices, emails, job cards and CSV exports. */
export function describeSize(
  sizeType: SizeType,
  ringSize: string
): string | null {
  if (sizeType === "CHAIN_LENGTH") return `Chain length ${ringSize} in`;
  if (sizeType === "RING") return `Ring size ${ringSize}`;
  return null;
}

/** Returns an error message if the value is not valid for this category, else null. */
export function validateVariantValue(rules: CategoryRules, value: string): string | null {
  if (rules.sizeType === "CHAIN_LENGTH") {
    if (!(CHAIN_LENGTHS as readonly string[]).includes(value)) {
      return `Chain length must be one of ${CHAIN_LENGTHS.join(", ")} inches`;
    }
    return null;
  }
  if (rules.sizeType === "NONE") {
    if (value !== ONE_SIZE) return `This category needs a single ${ONE_SIZE} variant`;
    return null;
  }
  if (!/^\d{1,2}(?:\.\d)?$/.test(value)) return "Enter a valid ring size";
  return null;
}

/**
 * Production bootstrap and lazy safety net: ensure all four categories exist
 * with the right size type. Never creates products or sample catalog data.
 */
export async function ensureCategories() {
  for (const slug of CATEGORY_SLUGS) {
    const rule = CATEGORY_RULES[slug];
    await prisma.category.upsert({
      where: { slug },
      update: { name: rule.name, sizeType: rule.sizeType },
      create: { name: rule.name, slug, sizeType: rule.sizeType },
    });
  }
}

/** Resolve a category row's slug to its rules, preferring the stored size type. */
export function rulesForCategory(slug: string, sizeType?: SizeType): CategoryRules | undefined {
  const rules = getCategoryRules(slug);
  if (!rules) return undefined;
  if (sizeType && sizeType !== rules.sizeType) {
    return { ...rules, sizeType, ...rulesForSizeType(sizeType) };
  }
  return rules;
}

export type CategoryValidationInput = {
  categorySlug: CategorySlug;
  style: Style;
  isSetting?: boolean;
  variants?: { ringSize: string }[];
};

export type CategoryValidationIssue = { path: (string | number)[]; message: string };

/** Shared create/edit validation for every category's styles, sizes and flags. */
export function validateCategoryProduct(input: CategoryValidationInput): CategoryValidationIssue[] {
  const rules = CATEGORY_RULES[input.categorySlug];
  const issues: CategoryValidationIssue[] = [];

  if (!rules.allowedStyles.includes(input.style)) {
    issues.push({
      path: ["style"],
      message: `${rules.name} cannot use style ${input.style.replace(/_/g, " ").toLowerCase()}`,
    });
  }
  if (input.isSetting && !rules.allowsSetting) {
    issues.push({ path: ["isSetting"], message: "Only rings can be sold as settings" });
  }
  if (input.variants) {
    if (rules.sizeType === "NONE" && input.variants.length !== 1) {
      issues.push({
        path: ["variants"],
        message: "Earrings need exactly one size option",
      });
    }
    input.variants.forEach((variant, index) => {
      const error = validateVariantValue(rules, variant.ringSize);
      if (error) issues.push({ path: ["variants", index, "ringSize"], message: error });
    });
  }
  return issues;
}
