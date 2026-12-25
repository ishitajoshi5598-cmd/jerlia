import type { ProductOptionGroupKind } from "@prisma/client";

export const ENGRAVING_MAX_LENGTH = 20;
// Letters, numbers, spaces and basic punctuation only.
export const ENGRAVING_PATTERN = /^[A-Za-z0-9 .,'&!?()-]+$/;

export function normalizeEngravingText(raw: string | null | undefined): string | null {
  if (raw === null || raw === undefined) return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function isValidEngravingText(value: string): boolean {
  return value.length <= ENGRAVING_MAX_LENGTH && ENGRAVING_PATTERN.test(value);
}

export type SelectedOptionInput = {
  kind: ProductOptionGroupKind;
  value: string;
};

export type ProductOptionForPricing = {
  kind: ProductOptionGroupKind;
  label: string;
  options: {
    value: string;
    label: string;
    priceAdjustment: number;
    enabled: boolean;
  }[];
};

export type OrderOptionSnapshot = {
  // STONE is the centre stone added to a setting.
  kind: ProductOptionGroupKind | "STONE";
  groupLabel: string;
  value: string;
  label: string;
  priceAdjustmentCents: number;
};

export type ResolvedLineOptions = {
  snapshots: OrderOptionSnapshot[];
  optionAdjustmentCents: number;
};

function metalFamily(value: string): "gold" | "platinum" | null {
  if (/GOLD/i.test(value) || /^\d{1,2}\s*K/i.test(value)) return "gold";
  if (/^PT|PLAT/i.test(value)) return "platinum";
  return null;
}

/**
 * 18K is a gold purity and PT950 a platinum one, so they cannot be swapped.
 * A ring with no fitting purity saved at all still accepts what it offers.
 */
function purityFitsMetal(snapshots: OrderOptionSnapshot[], offeredPurities: string[]): boolean {
  const chosen = (kind: ProductOptionGroupKind) =>
    metalFamily(snapshots.find((snapshot) => snapshot.kind === kind)?.value ?? "");
  const metal = chosen("METAL_COLOUR");
  const purity = chosen("PURITY");
  if (!metal || !purity || metal === purity) return true;
  return !offeredPurities.some((value) => metalFamily(value) === metal);
}

export type ResolveOptionsResult =
  { ok: true; result: ResolvedLineOptions } | { ok: false; message: string };

/**
 * Validates a customer's selected options against the product's configured
 * option groups. Every group with at least one enabled option must have exactly
 * one enabled selection, and only options belonging to the product are allowed.
 */
export function resolveSelectedOptions(
  groups: ProductOptionForPricing[],
  selected: SelectedOptionInput[],
): ResolveOptionsResult {
  const seenKinds = new Set<string>();
  for (const option of selected) {
    if (seenKinds.has(option.kind)) {
      return { ok: false, message: "Each option can only be selected once" };
    }
    seenKinds.add(option.kind);
  }

  const activeGroups = groups
    .map((group) => ({
      ...group,
      enabledOptions: group.options.filter((option) => option.enabled),
    }))
    .filter((group) => group.enabledOptions.length > 0);

  const activeByKind = new Map(activeGroups.map((group) => [group.kind, group]));
  for (const option of selected) {
    if (!activeByKind.has(option.kind)) {
      return { ok: false, message: "Selected option is not available for this product" };
    }
  }

  const snapshots: OrderOptionSnapshot[] = [];
  let optionAdjustmentCents = 0;

  for (const group of activeGroups) {
    const chosen = selected.find((option) => option.kind === group.kind);
    if (!chosen) {
      return { ok: false, message: `${group.label} selection is required` };
    }
    const match = group.enabledOptions.find((option) => option.value === chosen.value);
    if (!match) {
      return { ok: false, message: `${group.label} selection is not available` };
    }
    snapshots.push({
      kind: group.kind,
      groupLabel: group.label,
      value: match.value,
      label: match.label,
      priceAdjustmentCents: match.priceAdjustment,
    });
    optionAdjustmentCents += match.priceAdjustment;
  }

  const offeredPurities = activeByKind.get("PURITY")?.enabledOptions.map((o) => o.value) ?? [];
  if (!purityFitsMetal(snapshots, offeredPurities)) {
    return { ok: false, message: "This purity is not available in the chosen metal" };
  }

  return { ok: true, result: { snapshots, optionAdjustmentCents } };
}

export type UnitPriceInput = {
  basePriceCents: number;
  variantAdjustmentCents: number;
  optionAdjustmentCents: number;
  engravingPriceCents: number;
};

/** Server-authoritative unit price: base + size adjustment + option adjustments + engraving. */
export function calculateUnitPriceCents(input: UnitPriceInput): number {
  return (
    input.basePriceCents +
    input.variantAdjustmentCents +
    input.optionAdjustmentCents +
    input.engravingPriceCents
  );
}

export function parseOrderOptionSnapshots(value: unknown): OrderOptionSnapshot[] {
  if (!Array.isArray(value)) return [];
  const snapshots: OrderOptionSnapshot[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    if (
      typeof raw.kind !== "string" ||
      typeof raw.groupLabel !== "string" ||
      typeof raw.value !== "string" ||
      typeof raw.label !== "string" ||
      typeof raw.priceAdjustmentCents !== "number"
    ) {
      continue;
    }
    snapshots.push({
      kind: raw.kind as OrderOptionSnapshot["kind"],
      groupLabel: raw.groupLabel,
      value: raw.value,
      label: raw.label,
      priceAdjustmentCents: raw.priceAdjustmentCents,
    });
  }
  return snapshots;
}

export function formatOrderOptionLine(snapshot: OrderOptionSnapshot): string {
  return `${snapshot.groupLabel}: ${snapshot.label}`;
}

export function formatEngravingLabel(engravingText: string | null | undefined): string | null {
  if (!engravingText) return null;
  return `Engraving: "${engravingText}"`;
}
