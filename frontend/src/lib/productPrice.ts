import type { Product } from "./types";

/**
 * Lowest possible price for a ring in integer cents: base price plus the
 * cheapest enabled option in each option group and the cheapest size variant
 * adjustment. Never returns a negative price.
 */
export function fromPriceCents(
  product: Pick<Product, "basePrice" | "variants" | "optionGroups" | "isSetting">
): number {
  let total = product.basePrice;
  for (const group of product.optionGroups ?? []) {
    // On a setting, weights only say which stones fit.
    if (product.isSetting && group.kind === "CARAT") continue;
    const adjustments = (group.options ?? [])
      .filter((option) => (option as { enabled?: boolean }).enabled !== false)
      .map((option) => option.priceAdjustment ?? 0);
    if (adjustments.length > 0) total += Math.min(...adjustments);
  }
  const variantAdjustments = (product.variants ?? [])
    .map((variant) => variant.priceAdjustment ?? 0)
    .filter((value) => Number.isFinite(value));
  if (variantAdjustments.length > 0) total += Math.min(0, ...variantAdjustments);
  return Math.max(0, Math.round(total));
}

/** Whether a ring can cost more than its lowest price (size or option adjustments). */
export function productHasPriceRange(
  product: Pick<Product, "variants" | "optionGroups" | "isSetting">
): boolean {
  const variantAdjustment = (product.variants ?? []).some(
    (variant) => (variant.priceAdjustment ?? 0) !== 0
  );
  const optionAdjustment = (product.optionGroups ?? []).some((group) =>
    !(product.isSetting && group.kind === "CARAT") && (group.options ?? []).some((option) => (option.priceAdjustment ?? 0) !== 0)
  );
  return variantAdjustment || optionAdjustment;
}

/** The price for the currently configured selections (base + group options + variant). */
export function configuredPriceCents(
  basePrice: number,
  adjustments: number[]
): number {
  return Math.max(0, Math.round(basePrice + adjustments.reduce((sum, value) => sum + value, 0)));
}
