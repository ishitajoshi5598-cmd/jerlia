export const ENGRAVING_MAX_LENGTH = 20;
export const ENGRAVING_PATTERN = /^[A-Za-z0-9 .,'&!?()\-]+$/;

export function isValidEngravingText(value: string): boolean {
  return value.length <= ENGRAVING_MAX_LENGTH && ENGRAVING_PATTERN.test(value);
}

export type EngravingValidation = {
  trimmed: string;
  normalized: string | null;
  invalid: boolean;
  remaining: number;
};

/** Shared by the ring page and the home page engraving preview. */
export function validateEngravingInput(raw: string): EngravingValidation {
  const trimmed = raw.trim();
  const invalid = trimmed.length > 0 && !isValidEngravingText(trimmed);
  return {
    trimmed,
    normalized: !invalid && trimmed.length > 0 ? trimmed : null,
    invalid,
    remaining: Math.max(0, ENGRAVING_MAX_LENGTH - raw.length),
  };
}
