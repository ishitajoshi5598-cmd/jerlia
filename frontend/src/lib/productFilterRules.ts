import { productPath } from "./categories.ts";

export type FilterableOptionGroup = {
  kind: string;
  options: Array<{ value: string; enabled?: boolean }>;
};

export type FilterableProduct = {
  metal: string;
  optionGroups?: FilterableOptionGroup[];
};

/**
 * Mirrors the server rule: a metal filter matches the product's primary metal
 * or any enabled METAL_COLOUR option with that value. Public product payloads
 * only include enabled options, so `enabled !== false` is also enforced here.
 */
export function productMatchesMetal(product: FilterableProduct, metal: string): boolean {
  if (product.metal === metal) return true;
  return (product.optionGroups ?? []).some(
    (group) =>
      group.kind === "METAL_COLOUR" &&
      group.options.some((option) => option.value === metal && option.enabled !== false)
  );
}

/** Mirrors the server rule: a carat filter matches an enabled CARAT option. */
export function productMatchesCarat(product: FilterableProduct, carat: string): boolean {
  return (product.optionGroups ?? []).some(
    (group) =>
      group.kind === "CARAT" &&
      group.options.some((option) => option.value === carat && option.enabled !== false)
  );
}

/**
 * Product detail links carry the active metal, carat, shape and size filters
 * through, on the product's own category path.
 */
export function productDetailHref(
  product: { slug: string; category?: { slug?: string | null } | null },
  filters: {
    metal?: string | null;
    carat?: string | null;
    shape?: string | null;
    size?: string | null;
  } = {},
): string {
  const query = new URLSearchParams();
  if (filters.metal) query.set("metal", filters.metal);
  if (filters.carat) query.set("carat", filters.carat);
  if (filters.shape) query.set("shape", filters.shape);
  if (filters.size) query.set("size", filters.size);
  const search = query.toString();
  return `${productPath(product)}${search ? `?${search}` : ""}`;
}

/**
 * Kept for callers that only know a slug: rings by default, or the category
 * passed explicitly. New code should use productPath() with the product.
 */
export function buildRingDetailHref(
  slug: string,
  filters: { metal?: string | null; carat?: string | null; shape?: string | null } = {},
  categorySlug: string = "rings",
): string {
  return productDetailHref({ slug, category: { slug: categorySlug } }, filters);
}
