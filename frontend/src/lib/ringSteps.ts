import { STONE_OPTIONS } from "./catalog.ts";

export type StoneChoice = { value: string; label: string; count: number };

/** The stones on offer among the rings that fit the other filters. */
export function stoneChoices(
  rings: { stone: string; shape: string | null; style: string }[],
  filters: { shape?: string; style?: string } = {},
): StoneChoice[] {
  const fitting = rings.filter(
    (ring) =>
      (!filters.shape || ring.shape === filters.shape) &&
      (!filters.style || ring.style === filters.style),
  );
  return STONE_OPTIONS.map((option) => ({
    ...option,
    count: fitting.filter((ring) => ring.stone === option.value).length,
  })).filter((choice) => choice.count > 0);
}

const ASKED_KEY = "jerlia_stone_asked";

/** The stone question opens by itself once per visit. */
export function wasStoneAsked(): boolean {
  try {
    return window.sessionStorage.getItem(ASKED_KEY) === "1";
  } catch {
    return true;
  }
}

export function rememberStoneAsked() {
  try {
    window.sessionStorage.setItem(ASKED_KEY, "1");
  } catch {
    // Without storage the question simply never opens by itself.
  }
}
