/** Whole calendar days from today to a date, read in the viewer's time zone. */
export function daysUntil(iso: string, now: Date = new Date()): number {
  const day = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((day(new Date(iso)) - day(now)) / 86_400_000);
}

export function dueLabel(days: number): string {
  if (days < 0) return `${-days} ${days === -1 ? "day" : "days"} late`;
  if (days === 0) return "Due today";
  return days === 1 ? "Due tomorrow" : `${days} days left`;
}
