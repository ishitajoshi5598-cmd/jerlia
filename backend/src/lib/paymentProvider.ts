import { createRazorpayOrder, getRazorpayKeys, type RazorpayOrder } from "./razorpay";

export type PaymentProviderName = "razorpay" | "fake";

export const FAKE_PAYMENT_ORDER_PREFIX = "fake_order_";
export const FAKE_PAYMENT_ID_PREFIX = "fake_pay_";

export type PaymentSession =
  | {
      provider: "razorpay";
      keyId: string;
      razorpayOrderId: string;
      amountCents: number;
      currency: string;
      stockReservationExpiresAt: string | null;
    }
  | {
      provider: "fake";
      fakeOrderId: string;
      amountCents: number;
      currency: string;
      stockReservationExpiresAt: string | null;
    };

export function isFakePaymentOrderId(orderId: string): boolean {
  return orderId.startsWith(FAKE_PAYMENT_ORDER_PREFIX);
}

/**
 * The fake provider is a development-only tool. In production it can never be
 * selected, even if PAYMENT_PROVIDER=fake is present (startup validation also
 * refuses that configuration).
 */
export function isFakePaymentProvider(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.NODE_ENV === "production") return false;
  return env.PAYMENT_PROVIDER?.trim().toLowerCase() === "fake";
}

export function getPaymentProviderName(env: NodeJS.ProcessEnv = process.env): PaymentProviderName {
  return isFakePaymentProvider(env) ? "fake" : "razorpay";
}

export function isOnlinePaymentAvailable(): boolean {
  if (isFakePaymentProvider()) return true;
  return getRazorpayKeys() !== null;
}

export type PaymentMode = "fake" | "off" | "test" | "live";

/** Which kind of money checkout handles right now, for the admin status line. */
export function getPaymentMode(): PaymentMode {
  if (isFakePaymentProvider()) return "fake";
  const keys = getRazorpayKeys();
  if (!keys) return "off";
  return keys.keyId.startsWith("rzp_live_") ? "live" : "test";
}

/**
 * Creates the provider-side order for a server-calculated amount. Razorpay
 * remains the default; the fake implementation is loaded lazily so it is
 * unreachable when NODE_ENV=production.
 */
export async function createProviderOrder(input: {
  amountCents: number;
  currency: "USD";
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrder> {
  if (isFakePaymentProvider()) {
    const fakeProvider = await import("./fakePaymentProvider");
    return fakeProvider.createFakePaymentOrder(input);
  }
  return createRazorpayOrder(input);
}

export function buildPaymentSession(
  order: {
    razorpayOrderId: string | null;
    totalCents: number;
    currency: string;
    stockReleaseAt: Date | null;
  },
  razorpayKeyId: string | null
): PaymentSession | null {
  if (!order.razorpayOrderId) return null;
  const stockReservationExpiresAt = order.stockReleaseAt?.toISOString() ?? null;

  if (isFakePaymentOrderId(order.razorpayOrderId)) {
    if (!isFakePaymentProvider()) return null;
    return {
      provider: "fake",
      fakeOrderId: order.razorpayOrderId,
      amountCents: order.totalCents,
      currency: order.currency,
      stockReservationExpiresAt,
    };
  }

  if (!razorpayKeyId) return null;
  return {
    provider: "razorpay",
    keyId: razorpayKeyId,
    razorpayOrderId: order.razorpayOrderId,
    amountCents: order.totalCents,
    currency: order.currency,
    stockReservationExpiresAt,
  };
}
