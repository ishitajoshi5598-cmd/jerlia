import { addBusinessDays } from "./shipsBy.ts";

export type DeliveryWindow = { earliest: Date; latest: Date };

type Transit = { min: number; max: number; business: boolean };

/**
 * Reads the owner's delivery text: "7 to 10 business days", "about 5 days",
 * "2-3 weeks". Returns null when it holds no number, so nothing is invented.
 */
export function parseTransit(text: string | null | undefined): Transit | null {
  if (!text) return null;
  const numbers = (text.match(/\d+/g) ?? [])
    .slice(0, 2)
    .map(Number)
    .filter((value) => value > 0 && value <= 90);
  if (numbers.length === 0) return null;
  const unit = /week/i.test(text) ? 7 : 1;
  return {
    min: Math.min(...numbers) * unit,
    max: Math.max(...numbers) * unit,
    business: unit === 1 && /business|working/i.test(text),
  };
}

/** When a ring ordered now should arrive: dispatch days, then time in transit. */
export function deliveryWindow(
  dispatchDays: number,
  deliveryText: string | null | undefined,
  now: Date = new Date()
): DeliveryWindow | null {
  const transit = parseTransit(deliveryText);
  if (!transit || !Number.isFinite(dispatchDays) || dispatchDays < 0) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dispatched = addBusinessDays(today, dispatchDays);
  const after = (days: number) => {
    if (transit.business) return addBusinessDays(dispatched, days);
    return new Date(dispatched.getFullYear(), dispatched.getMonth(), dispatched.getDate() + days);
  };
  return { earliest: after(transit.min), latest: after(transit.max) };
}

/** A date input's "2027-02-14" as midnight on that day here, or null. */
export function parseDateInput(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return date.getMonth() === Number(match[2]) - 1 ? date : null;
}

export function toDateInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export type DateVerdict = "yes" | "close" | "no";

/** "yes" only when even the slowest estimate arrives by the wanted day. */
export function arrivesBy(wanted: Date, window: DeliveryWindow): DateVerdict {
  if (wanted.getTime() >= window.latest.getTime()) return "yes";
  return wanted.getTime() >= window.earliest.getTime() ? "close" : "no";
}
