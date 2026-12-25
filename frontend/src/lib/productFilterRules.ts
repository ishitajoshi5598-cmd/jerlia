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

/** Ring detail links carry the active metal and carat filters through. */
export function buildRingDetailHref(
  slug: string,
  filters: { metal?: string | null; carat?: string | null; shape?: string | null } = {}
): string {
  const query = new URLSearchParams();
  if (filters.metal) query.set("metal", filters.metal);
  if (filters.carat) query.set("carat", filters.carat);
  if (filters.shape) query.set("shape", filters.shape);
  const search = query.toString();
  return `/rings/${encodeURIComponent(slug)}${search ? `?${search}` : ""}`;
}
