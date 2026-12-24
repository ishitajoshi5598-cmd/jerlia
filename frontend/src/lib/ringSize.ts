/**
 * US ring sizes in millimetres, and the size a customer has saved.
 *
 * Inside diameter = 11.63 mm + 0.8128 mm per size. This gives the same
 * circumferences the size guide has always listed: 49.3, 51.9, 54.4, 57.0 and
 * 59.5 mm for sizes 5 to 9.
 */
import { SIZE_OPTIONS } from "./catalog.ts";

const BASE_MM = 11.63;
const STEP_MM = 0.8128;

/** Bank cards are 85.60 x 53.98 mm everywhere (ISO/IEC 7810, ID-1). */
export const CARD_SHORT_MM = 53.98;
export const CARD_CORNER_MM = 3.18;

/** A US quarter is 24.26 mm across (US Mint). */
export const QUARTER_MM = 24.26;

export function diameterForSize(size: number): number {
  return BASE_MM + STEP_MM * size;
}

export function circumferenceForSize(size: number): number {
  return diameterForSize(size) * Math.PI;
}

export function sizeForDiameter(diameterMm: number): number {
  return (diameterMm - BASE_MM) / STEP_MM;
}

export function sizeForCircumference(circumferenceMm: number): number {
  return sizeForDiameter(circumferenceMm / Math.PI);
}

/** "6", "6½", "6¼": quarter sizes, the way US jewellers write them. */
export function formatUsSize(size: number): string {
  const quarters = Math.round(size * 4);
  const whole = Math.floor(quarters / 4);
  return `${whole}${["", "\u00bc", "\u00bd", "\u00be"][quarters - whole * 4]}`;
}

export type SizeAdvice = {
  /** A size we make, or null when the finger is outside our range. */
  size: string | null;
  /** True when the measurement falls between two of our sizes. */
  between: boolean;
  tooSmall: boolean;
  tooLarge: boolean;
};

/**
 * The size to order for a measurement. Between two sizes we advise the larger
 * one, because a ring that will not pass the knuckle cannot be worn at all.
 */
export function adviseSize(
  measured: number,
  offered: readonly string[] = SIZE_OPTIONS
): SizeAdvice {
  const sizes = offered
    .map(Number)
    .filter((value) => Number.isFinite(value))
    .sort((a, b) => a - b);
  const none: SizeAdvice = { size: null, between: false, tooSmall: false, tooLarge: false };
  if (sizes.length === 0 || !Number.isFinite(measured)) return none;
  const smallest = sizes[0];
  const largest = sizes[sizes.length - 1];
  if (measured < smallest - 0.25) return { ...none, tooSmall: true };
  if (measured > largest + 0.25) return { ...none, tooLarge: true };

  const nearest = sizes.reduce((best, size) =>
    Math.abs(size - measured) < Math.abs(best - measured) ? size : best
  );
  if (Math.abs(nearest - measured) <= 0.25) {
    return { ...none, size: String(nearest) };
  }
  const larger = sizes.find((size) => size >= measured) ?? largest;
  return { ...none, size: String(larger), between: true };
}

/* ------------------------------------------------- kept on this device only */

/** What the server stores as the size of a ring ordered without one. */
export function isSizeToConfirm(ringSize: string | null | undefined): boolean {
  return ringSize === "to be confirmed";
}

const SIZE_KEY = "jerlia.ringSize";
const SCALE_KEY = "jerlia.screenScale";
export const RING_SIZE_EVENT = "jerlia:ring-size";

/** CSS pixels per millimetre, from a large monitor to a small phone. */
export const MIN_PX_PER_MM = 2.6;
export const MAX_PX_PER_MM = 9;

/**
 * Browser zoom changes how many CSS pixels fit in a millimetre and changes
 * devicePixelRatio by the same amount, so the scale is stored in device pixels.
 */
function devicePixels(): number {
  return window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
}

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // Storage is blocked in this browser.
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage is blocked: the size is simply not remembered.
  }
}

export function readSavedSize(): string | null {
  const value = read(SIZE_KEY);
  return value && (SIZE_OPTIONS as readonly string[]).includes(value) ? value : null;
}

export function saveSize(size: string | null) {
  write(SIZE_KEY, size);
  window.dispatchEvent(new Event(RING_SIZE_EVENT));
}

export function readScreenScale(): number | null {
  const stored = Number(read(SCALE_KEY));
  const value = stored / devicePixels();
  return Number.isFinite(value) && value >= MIN_PX_PER_MM && value <= MAX_PX_PER_MM ? value : null;
}

export function saveScreenScale(pxPerMm: number | null) {
  write(SCALE_KEY, pxPerMm === null ? null : (pxPerMm * devicePixels()).toFixed(3));
}
