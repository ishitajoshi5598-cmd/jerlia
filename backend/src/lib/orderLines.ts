import type { ProductOptionGroupKind } from "@prisma/client";
import {
  calculateUnitPriceCents,
  isValidEngravingText,
  normalizeEngravingText,
  resolveSelectedOptions,
  type OrderOptionSnapshot,
  type SelectedOptionInput,
} from "./productOptions";

export type LineOptionGroup = {
  kind: ProductOptionGroupKind;
  label: string;
  options: {
    value: string;
    label: string;
    priceAdjustment: number;
    enabled: boolean;
  }[];
};

export type ResolvedPricedLine = {
  snapshots: OrderOptionSnapshot[];
  optionAdjustmentCents: number;
  engravingText: string | null;
  engravingPriceCents: number;
  unitPriceCents: number;
};

export type ResolvePricedLineResult =
  | { ok: true; line: ResolvedPricedLine }
  | { ok: false; message: string; field: "options" | "engraving" };

/**
 * Server-authoritative price calculation for one cart/order line:
 * base + size adjustment + selected option adjustments + engraving price.
 */
export function resolvePricedLine(input: {
  basePriceCents: number;
  variantAdjustmentCents: number;
  optionGroups: LineOptionGroup[];
  selectedOptions: SelectedOptionInput[];
  engravingText: string | null | undefined;
  engravingPriceCents: number;
}): ResolvePricedLineResult {
  const optionsResult = resolveSelectedOptions(input.optionGroups, input.selectedOptions);
  if (!optionsResult.ok) {
    return { ok: false, message: optionsResult.message, field: "options" };
  }

  const engravingText = normalizeEngravingText(input.engravingText);
  if (engravingText !== null && !isValidEngravingText(engravingText)) {
    return {
      ok: false,
      message: "Engraving must be 20 characters or fewer using letters, numbers, spaces and basic punctuation",
      field: "engraving",
    };
  }

  const appliedEngravingPriceCents = engravingText === null ? 0 : input.engravingPriceCents;
  const unitPriceCents = calculateUnitPriceCents({
    basePriceCents: input.basePriceCents,
    variantAdjustmentCents: input.variantAdjustmentCents,
    optionAdjustmentCents: optionsResult.result.optionAdjustmentCents,
    engravingPriceCents: appliedEngravingPriceCents,
  });

  if (unitPriceCents < 0) {
    return { ok: false, message: "This configuration is not available", field: "options" };
  }

  return {
    ok: true,
    line: {
      snapshots: optionsResult.result.snapshots,
      optionAdjustmentCents: optionsResult.result.optionAdjustmentCents,
      engravingText,
      engravingPriceCents: appliedEngravingPriceCents,
      unitPriceCents,
    },
  };
}
