/** Stored as the size of a ring ordered without one. Reads well after "Size". */
export const SIZE_TO_CONFIRM = "to be confirmed";

type SizedVariant = { ringSize: string; priceAdjustment: number | null };

/** Size and size surcharge for a line. Without a chosen size the usual price applies. */
export function lineSize(variant: SizedVariant, sizeToConfirm: boolean) {
  return sizeToConfirm
    ? { ringSize: SIZE_TO_CONFIRM, adjustmentCents: 0 }
    : { ringSize: variant.ringSize, adjustmentCents: variant.priceAdjustment ?? 0 };
}
