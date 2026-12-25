import { centsToDollarInput } from "./format.ts";
import type { StoneGrade, StonePrice, StoneType } from "./stones.ts";

/** Typed dollar amounts by priceKey. An empty one is a stone that is not sold. */
export type StonePriceForm = Record<string, string>;

export function priceKey(grade: StoneGrade): string {
  return [grade.type, grade.carat, grade.colour, grade.clarity].join("|");
}

export function pricesToForm(prices: StonePrice[]): StonePriceForm {
  return Object.fromEntries(
    prices.map((price) => [priceKey(price), centsToDollarInput(price.priceCents)]),
  );
}

export type StonePriceFormResult =
  { ok: true; prices: StonePrice[] } | { ok: false; key: string; type: StoneType };

export function pricesFromForm(form: StonePriceForm): StonePriceFormResult {
  const prices: StonePrice[] = [];
  for (const [key, typed] of Object.entries(form)) {
    const text = typed.trim().replace(/^\$/, "").replace(/,/g, "");
    if (!text) continue;
    const [type, carat, colour, clarity] = key.split("|") as [StoneType, string, string, string];
    const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(text);
    const priceCents = match ? Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0")) : 0;
    if (priceCents < 1) return { ok: false, key, type };
    prices.push({ type, carat, colour, clarity, priceCents });
  }
  return { ok: true, prices };
}
