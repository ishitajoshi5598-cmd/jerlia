/** Digits only, without the +1 that US numbers and browser autofill may add. */
export function phoneDigits(value: string): string {
  return value.replace(/\D/g, "").replace(/^1/, "");
}

/** What is wrong with a US phone number, or null when it is fine. */
export function phoneProblem(value: string): string | null {
  const count = phoneDigits(value).length;
  if (count === 0) return "Phone number is required.";
  if (count !== 10) return `Phone number must be 10 digits. You entered ${count}.`;
  return null;
}

/** Letters, plus the marks real city names use: St. Louis, Coeur d'Alene, Winston-Salem. */
const CITY_PATTERN = /^\p{L}[\p{L} .'\u2019-]*$/u;

export function cityProblem(value: string): string | null {
  const city = value.trim();
  if (!city) return "City is required.";
  if (!CITY_PATTERN.test(city)) return "City name can only have letters, no numbers or symbols.";
  return null;
}
