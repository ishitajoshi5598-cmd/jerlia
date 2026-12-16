// Payment handling is intentionally separated so an online gateway can be
// added later without touching cart/checkout logic.
export const PAYMENT_METHOD = "CASH_ON_DELIVERY" as const;
export type PaymentMethod = typeof PAYMENT_METHOD;

export const PAYMENT_METHOD_LABEL = "Cash on delivery";

export function paymentMethodLabel(method: string): string {
  return method === PAYMENT_METHOD ? PAYMENT_METHOD_LABEL : method;
}
