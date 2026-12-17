import { randomBytes } from "crypto";
import { ApiError } from "../middleware/errorHandler";
import type { RazorpayOrder } from "./razorpay";
import { FAKE_PAYMENT_ID_PREFIX, FAKE_PAYMENT_ORDER_PREFIX } from "./paymentProvider";

/**
 * Development-only fake payment provider. The paymentProvider module loads
 * this file lazily only when NODE_ENV is not production and
 * PAYMENT_PROVIDER=fake. These guards are a second line of defence.
 */
function assertNotProduction(): void {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Fake payment provider is disabled in production");
  }
}

export function createFakePaymentOrder(input: {
  amountCents: number;
  currency: "USD";
  receipt: string;
  notes?: Record<string, string>;
}): RazorpayOrder {
  assertNotProduction();
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0 || input.currency !== "USD") {
    throw new ApiError(502, "Unable to start online payment. Please try again.", {
      reason: "PAYMENT_PROVIDER_ERROR",
    });
  }
  return {
    id: `${FAKE_PAYMENT_ORDER_PREFIX}${randomBytes(12).toString("hex")}`,
    amount: input.amountCents,
    currency: input.currency,
  };
}

export function createFakePaymentId(): string {
  assertNotProduction();
  return `${FAKE_PAYMENT_ID_PREFIX}${randomBytes(12).toString("hex")}`;
}
