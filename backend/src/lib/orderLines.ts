import type { ProductOptionGroupKind, Shape } from "@prisma/client";
import {
  describeStone,
  gradeKey,
  settingTakesCarat,
  shapesForSetting,
  stoneKey,
  type ChosenStone,
} from "./centreStones";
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
  | { ok: false; message: string; field: "options" | "engraving" | "stone" };

/** The parts of a product that decide which centre stones it takes. */
export type SettingInfo = { isSetting: boolean; shape: Shape | null; settingShapes: Shape[] };

/**
 * Server-authoritative price calculation for one cart/order line:
 * base + size adjustment + selected option adjustments + engraving price,
 * plus the centre stone when the ring is a setting.
 */
export function resolvePricedLine(input: {
  basePriceCents: number;
  variantAdjustmentCents: number;
  optionGroups: LineOptionGroup[];
  selectedOptions: SelectedOptionInput[];
  engravingText: string | null | undefined;
  engravingPriceCents: number;
  setting: SettingInfo;
  stone: ChosenStone | undefined;
  /** Current stone prices by gradeKey. */
  stonePrices: Map<string, number>;
}): ResolvePricedLineResult {
  const { setting, stone } = input;
  let stonePriceCents = 0;
  if (setting.isSetting) {
    if (!stone) return { ok: false, message: "Choose a centre stone for this ring", field: "stone" };
    const price = input.stonePrices.get(gradeKey(stone));
    const fits =
      shapesForSetting({ ...setting, optionGroups: input.optionGroups }).includes(stone.shape) &&
      settingTakesCarat({ ...setting, optionGroups: input.optionGroups }, stone.carat);
    if (price === undefined || !fits) {
      return { ok: false, message: "This stone is no longer available for this ring", field: "stone" };
    }
    stonePriceCents = price;
  } else if (stone) {
    return { ok: false, message: "This ring comes with its own stone", field: "stone" };
  }

  // A setting's weights only say which stones fit; the stone has its own price.
  const optionGroups = setting.isSetting
    ? input.optionGroups.filter((group) => group.kind !== "CARAT")
    : input.optionGroups;
  const optionsResult = resolveSelectedOptions(optionGroups, input.selectedOptions);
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
  const snapshots = [...optionsResult.result.snapshots];
  if (stone) {
    snapshots.push({
      kind: "STONE",
      groupLabel: "Centre stone",
      value: stoneKey(stone),
      label: describeStone(stone),
      priceAdjustmentCents: stonePriceCents,
    });
  }
  const optionAdjustmentCents = optionsResult.result.optionAdjustmentCents + stonePriceCents;
  const unitPriceCents = calculateUnitPriceCents({
    basePriceCents: input.basePriceCents,
    variantAdjustmentCents: input.variantAdjustmentCents,
    optionAdjustmentCents,
    engravingPriceCents: appliedEngravingPriceCents,
  });

  if (unitPriceCents < 0) {
    return { ok: false, message: "This configuration is not available", field: "options" };
  }

  return {
    ok: true,
    line: {
      snapshots,
      optionAdjustmentCents,
      engravingText,
      engravingPriceCents: appliedEngravingPriceCents,
      unitPriceCents,
    },
  };
}
