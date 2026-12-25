export function formatPriceCents(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

/** Shop-window price: "$1,355", but "$1,355.50" when there are cents. Totals keep both. */
export function formatPriceShort(cents: number): string {
  return formatPriceCents(cents).replace(/\.00$/, "");
}

export function centsToDollarInput(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const absolute = Math.abs(cents);
  return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, "0")}`;
}
