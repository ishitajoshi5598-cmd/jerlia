export const METAL_OPTIONS = [
  { value: "YELLOW_GOLD", label: "Yellow gold" },
  { value: "WHITE_GOLD", label: "White gold" },
  { value: "ROSE_GOLD", label: "Rose gold" },
  { value: "PLATINUM", label: "Platinum" },
  { value: "SILVER", label: "Silver" },
] as const;

export const STONE_OPTIONS = [
  { value: "DIAMOND", label: "Diamond" },
  { value: "RUBY", label: "Ruby" },
  { value: "EMERALD", label: "Emerald" },
  { value: "SAPPHIRE", label: "Sapphire" },
  { value: "NONE", label: "No stone" },
] as const;

export const STYLE_OPTIONS = [
  { value: "SOLITAIRE", label: "Solitaire" },
  { value: "HALO", label: "Halo" },
  { value: "BAND", label: "Band" },
  { value: "VINTAGE", label: "Vintage" },
  { value: "STACKABLE", label: "Stackable" },
] as const;

export const SIZE_OPTIONS = ["5", "6", "7", "8", "9"] as const;

export const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
] as const;

export type SortValue = (typeof SORT_OPTIONS)[number]["value"];

export function labelForMetal(value: string): string {
  return METAL_OPTIONS.find((o) => o.value === value)?.label ?? value;
}
export function labelForStone(value: string): string {
  return STONE_OPTIONS.find((o) => o.value === value)?.label ?? value;
}
export function labelForStyle(value: string): string {
  return STYLE_OPTIONS.find((o) => o.value === value)?.label ?? value;
}
export function labelForSort(value: string): string {
  return SORT_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

export function formatMetal(value: string): string {
  return labelForMetal(value);
}
export function formatStone(value: string): string {
  return labelForStone(value);
}
export function formatEnumLabel(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
