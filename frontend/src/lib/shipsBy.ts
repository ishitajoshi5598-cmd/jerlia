/**
 * Adds dispatchDays business days (Monday-Friday) to a starting date.
 * The starting day itself is not counted; Saturdays and Sundays are skipped.
 */
export function addBusinessDays(start: Date, dispatchDays: number): Date {
  const result = new Date(start.getTime());
  let remaining = Math.max(0, Math.floor(dispatchDays));
  while (remaining > 0) {
    result.setDate(result.getDate() + 1);
    const day = result.getDay();
    if (day !== 0 && day !== 6) remaining -= 1;
  }
  return result;
}

export function formatShipsByDate(date: Date, locale = "en-US"): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(date);
}

/** "Order today, ships by <date>" copy for the ring page. */
export function shipsByLabel(dispatchDays: number, now: Date = new Date()): string {
  const shipsBy = addBusinessDays(now, Number.isFinite(dispatchDays) ? dispatchDays : 0);
  return `Order today, ships by ${formatShipsByDate(shipsBy)}`;
}
