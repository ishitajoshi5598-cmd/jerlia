/** Words that keep their own capitals. */
const NAMES: Record<string, string> = { jerlia: "Jerlia", usa: "USA", us: "US", india: "India" };

/**
 * Store text typed in capitals ("WITHIN 24 HOURS"), set in sentence case.
 * Anything already written in mixed case is left exactly as it was typed.
 */
export function plainCase(text: string): string {
  if (!/[A-Z]{2}/.test(text) || text !== text.toUpperCase()) return text;
  const lower = text.toLowerCase().replace(/[a-z]+/g, (word) => NAMES[word] ?? word);
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}
