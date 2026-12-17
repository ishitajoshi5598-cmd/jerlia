const MONEY_PATTERN = /^-?\d+(?:\.\d{1,2})?$/;

/**
 * Convert a dollar amount (e.g. "1250.50") to integer cents.
 * Rejects anything that cannot be represented exactly in cents.
 */
export function dollarsToCents(value: string | number): number {
  const raw = typeof value === "number" ? String(value) : value.trim();
  if (!MONEY_PATTERN.test(raw)) {
    throw new Error("Invalid dollar amount");
  }

  const negative = raw.startsWith("-");
  const [whole, fraction = ""] = raw.replace("-", "").split(".");
  const cents = Number(whole) * 100 + Number((fraction + "00").slice(0, 2));

  if (!Number.isSafeInteger(cents)) {
    throw new Error("Amount is too large");
  }
  return negative ? -cents : cents;
}

export function centsToDollars(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const absolute = Math.abs(cents);
  return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, "0")}`;
}
