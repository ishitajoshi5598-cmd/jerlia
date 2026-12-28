/** Digits only, without the +1 that US numbers and browser autofill may add. */
export function phoneDigits(value: string): string {
  return value.replace(/\D/g, "").replace(/^1/, "");
}

/**
 * What the phone box keeps while someone types: digits, and no eleventh one.
 * A longer number that is pasted stays whole, so the message can say so.
 */
export function phoneInput(value: string, previous: string): string {
  const typed = value.replace(/\D/g, "");
  const digits = typed.length === 11 && typed.startsWith("1") && previous.length < 10 ? typed.slice(1) : typed;
  return digits.length > 10 && digits.length === previous.length + 1 ? previous : digits;
}

/** Letters and the marks real city names use; numbers never appear. */
export function cityInput(value: string): string {
  return value.replace(/[^\p{L} .'\u2019-]/gu, "");
}

/** Digits only. The dash of a nine-digit ZIP code is put in for the customer. */
export function zipInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 9);
  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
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
