import type { ProductOption, ProductOptionGroup } from "./types.ts";
import { parseCarat } from "./stoneGeometry.ts";

export type OptionSelections = Record<string, string>;

/** Smallest stone first, whatever order the options were saved in. */
export function sortCarats<T extends { value: string }>(options: T[]): T[] {
  return [...options].sort((a, b) => (parseCarat(a.value) ?? 0) - (parseCarat(b.value) ?? 0));
}

function purityFamily(value: string): "gold" | "platinum" | "silver" | "other" {
  if (/^PT|PLAT/i.test(value)) return "platinum";
  if (/^\d{1,2}\s*K/i.test(value)) return "gold";
  if (/925|SILVER/i.test(value)) return "silver";
  return "other";
}

function metalFamily(value: string): "gold" | "platinum" | "silver" | "other" {
  if (/GOLD/i.test(value)) return "gold";
  if (/PLATINUM/i.test(value)) return "platinum";
  if (/SILVER/i.test(value)) return "silver";
  return "other";
}

/** Purities that exist for a metal: 18K is a gold purity, PT950 a platinum one. */
export function puritiesForMetal<T extends { value: string }>(
  metal: string | null | undefined,
  options: T[],
): T[] {
  const family = metalFamily(metal ?? "");
  if (family === "other") return options;
  const fitting = options.filter((option) => {
    const purity = purityFamily(option.value);
    return purity === family || purity === "other";
  });
  return fitting.length > 0 ? fitting : options;
}

// The zero-adjustment choice keeps the first price equal to the listed price.
export function defaultOptionValue(options: ProductOption[], preferred?: string): string {
  const free = options.filter((option) => option.priceAdjustment === 0);
  return (free.find((option) => option.value === preferred) ?? free[0] ?? options[0]).value;
}

export type MetalChoice<T> = { metal: T; purity: T };

/** Metal and purity as one decision: 14K yellow, 18K white and so on. */
export function metalChoices<T extends { value: string }>(
  metals: T[],
  purities: T[],
): MetalChoice<T>[] {
  return metals.flatMap((metal) =>
    puritiesForMetal(metal.value, purities).map((purity) => ({ metal, purity })),
  );
}

/** Moves the purity to one that exists when the metal has changed. */
export function fitPurity(groups: ProductOptionGroup[], selections: OptionSelections) {
  const group = groups.find((g) => g.kind === "PURITY" && g.options.length > 0);
  if (!group) return selections;
  const fitting = puritiesForMetal(selections.METAL_COLOUR, group.options);
  if (fitting.some((option) => option.value === selections.PURITY)) return selections;
  return { ...selections, PURITY: defaultOptionValue(fitting) };
}

/** First choices for a ring. A metal or carat from the link wins when offered. */
export function defaultSelections(
  product: { metal: string; optionGroups?: ProductOptionGroup[] },
  requested: { metal?: string | null; carat?: string | null } = {},
): OptionSelections {
  const groups = product.optionGroups ?? [];
  const selections: OptionSelections = {};
  for (const group of groups) {
    if (group.options.length === 0) continue;
    const wanted =
      group.kind === "METAL_COLOUR"
        ? requested.metal
        : group.kind === "CARAT"
          ? requested.carat
          : null;
    const match = wanted
      ? group.options.find(
          (option) =>
            option.value === wanted || option.label.toLowerCase() === wanted.toLowerCase(),
        )
      : undefined;
    selections[group.kind] =
      match?.value ??
      defaultOptionValue(group.options, group.kind === "METAL_COLOUR" ? product.metal : undefined);
  }
  return fitPurity(groups, selections);
}
