import type { Metal, Prisma } from "@prisma/client";

export type FilterOptionLike = { value: string; enabled?: boolean };
export type FilterOptionGroupLike = { kind: string; options: FilterOptionLike[] };
export type FilterableProductLike = {
  metal: string;
  optionGroups?: FilterOptionGroupLike[];
};

/**
 * Public metal filtering matches either the product's primary metal or an
 * enabled METAL_COLOUR option (for example a white gold variant of a ring
 * whose base metal is yellow gold).
 */
export function productMatchesMetal(product: FilterableProductLike, metal: string): boolean {
  if (product.metal === metal) return true;
  return (product.optionGroups ?? []).some(
    (group) =>
      group.kind === "METAL_COLOUR" &&
      group.options.some((option) => option.value === metal && option.enabled !== false)
  );
}

/** Public carat filtering matches an enabled CARAT option with that value. */
export function productMatchesCarat(product: FilterableProductLike, carat: string): boolean {
  return (product.optionGroups ?? []).some(
    (group) =>
      group.kind === "CARAT" &&
      group.options.some((option) => option.value === carat && option.enabled !== false)
  );
}

/** Prisma equivalent of productMatchesMetal for list filtering. */
export function productMetalWhere(metal: Metal): Prisma.ProductWhereInput {
  return {
    OR: [
      { metal },
      {
        optionGroups: {
          some: {
            kind: "METAL_COLOUR",
            options: { some: { enabled: true, value: metal } },
          },
        },
      },
    ],
  };
}

/** Prisma equivalent of productMatchesCarat for list filtering. */
export function productCaratWhere(carat: string): Prisma.ProductWhereInput {
  return {
    optionGroups: {
      some: {
        kind: "CARAT",
        options: { some: { enabled: true, value: carat } },
      },
    },
  };
}
