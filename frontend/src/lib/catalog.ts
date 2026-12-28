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

export const SHAPE_OPTIONS = [
  { value: "ROUND", label: "Round" },
  { value: "OVAL", label: "Oval" },
  { value: "PEAR", label: "Pear" },
  { value: "EMERALD", label: "Emerald" },
  { value: "RADIANT", label: "Radiant" },
  { value: "MARQUISE", label: "Marquise" },
  { value: "CUSHION", label: "Cushion" },
  { value: "ELONGATED_CUSHION", label: "Elongated cushion" },
  { value: "ELONGATED_HEXAGON", label: "Elongated hexagon" },
  { value: "PRINCESS", label: "Princess" },
  { value: "ASSCHER", label: "Asscher" },
  { value: "TOI_ET_MOI", label: "Toi et moi" },
] as const;

export const STYLE_OPTIONS = [
  { value: "SOLITAIRE", label: "Solitaire" },
  { value: "HALO", label: "Halo" },
  { value: "THREE_STONE", label: "Three stone" },
  { value: "SIDE_STONES", label: "Side stones" },
  { value: "BEZEL", label: "Bezel" },
  { value: "TWO_STONE", label: "Two stone" },
  { value: "BAND", label: "Band" },
  { value: "VINTAGE", label: "Vintage" },
  { value: "STACKABLE", label: "Stackable" },
  { value: "PENDANT", label: "Pendant" },
  { value: "CHAIN", label: "Chain" },
  { value: "TENNIS", label: "Tennis" },
  { value: "STUD", label: "Stud" },
  { value: "HOOP", label: "Hoop" },
  { value: "HUGGIE", label: "Huggie" },
  { value: "DROP", label: "Drop" },
] as const;

export const SIZE_OPTIONS = ["5", "6", "7", "8", "9"] as const;

export const CARAT_OPTIONS = [
  "1ct",
  "1.5ct",
  "2ct",
  "2.5ct",
  "3ct",
  "3.5ct",
  "4ct",
] as const;
export type CaratValue = (typeof CARAT_OPTIONS)[number];

export function isCaratValue(value: string | null | undefined): value is CaratValue {
  return typeof value === "string" && (CARAT_OPTIONS as readonly string[]).includes(value);
}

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
export function labelForShape(value: string | null | undefined): string {
  if (!value) return "";
  return SHAPE_OPTIONS.find((o) => o.value === value)?.label ?? formatEnumLabel(value);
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
export function formatShape(value: string | null | undefined): string {
  return labelForShape(value);
}
export function formatEnumLabel(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export const METAL_SWATCH_BACKGROUNDS: Record<string, string> = {
  YELLOW_GOLD: "var(--metal-yellow)",
  WHITE_GOLD: "var(--metal-white)",
  ROSE_GOLD: "var(--metal-rose)",
  PLATINUM: "var(--metal-platinum)",
  SILVER: "var(--metal-silver)",
};

export function metalSwatchBackground(value: string): string {
  return METAL_SWATCH_BACKGROUNDS[value] ?? METAL_SWATCH_BACKGROUNDS.WHITE_GOLD;
}
