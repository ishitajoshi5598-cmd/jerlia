import { createHmac, timingSafeEqual } from "crypto";
import { z } from "zod";
import { ApiError } from "../middleware/errorHandler";

const RAZORPAY_ORDERS_URL = "https://api.razorpay.com/v1/orders";
const RAZORPAY_REQUEST_TIMEOUT_MS = 15_000;

type RazorpayKeys = {
  keyId: string;
  keySecret: string;
};

function readKeyId(): string {
  return process.env.RAZORPAY_KEY_ID?.trim() ?? "";
}

function readKeySecret(): string {
  return process.env.RAZORPAY_KEY_SECRET?.trim() ?? "";
}

function readWebhookSecret(): string {
  return process.env.RAZORPAY_WEBHOOK_SECRET?.trim() ?? "";
}

/**
 * Live keys charge real cards, so they only work in production. Everywhere
 * else a live key counts as no key at all.
 */
export function isAllowedRazorpayKeyId(keyId: string, env: NodeJS.ProcessEnv = process.env): boolean {
  if (keyId.startsWith("rzp_test_")) return true;
  return keyId.startsWith("rzp_live_") && env.NODE_ENV === "production";
}

/** Returns null when keys are missing or not allowed here. Never log values. */
export function getRazorpayKeys(): RazorpayKeys | null {
  const keyId = readKeyId();
  const keySecret = readKeySecret();
  if (!keyId || !keySecret) return null;
  if (!isAllowedRazorpayKeyId(keyId)) return null;
  return { keyId, keySecret };
}

export function getRazorpayWebhookSecret(): string | null {
  const secret = readWebhookSecret();
  return secret || null;
}

function safeEqualHex(expectedHex: string, received: string): boolean {
  if (!/^[a-f0-9]+$/i.test(received)) return false;
  const a = Buffer.from(expectedHex, "hex");
  const b = Buffer.from(received, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function verifyPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  secret: string;
}): boolean {
  const expected = createHmac("sha256", params.secret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest("hex");
  return safeEqualHex(expected, params.signature.trim());
}

export function verifyWebhookSignature(rawBody: Buffer, signature: string, secret: string): boolean {
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature.trim());
}

const razorpayOrderResponseSchema = z.object({
  id: z.string().min(1),
  amount: z.number().int().positive(),
  currency: z.string().min(3),
});

export type RazorpayOrder = z.infer<typeof razorpayOrderResponseSchema>;

export async function createRazorpayOrder(input: {
  amountCents: number;
  currency: "USD";
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrder> {
  const keys = getRazorpayKeys();
  if (!keys) {
    throw new ApiError(503, "Online payment is not configured", { reason: "PAYMENT_NOT_CONFIGURED" });
  }

  const auth = Buffer.from(`${keys.keyId}:${keys.keySecret}`).toString("base64");
  let response: Response;
  try {
    response = await fetch(RAZORPAY_ORDERS_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: input.amountCents,
        currency: input.currency,
        receipt: input.receipt,
        ...(input.notes ? { notes: input.notes } : {}),
      }),
      signal: AbortSignal.timeout(RAZORPAY_REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new ApiError(502, "Unable to start online payment. Please try again.", {
      reason: "PAYMENT_PROVIDER_UNAVAILABLE",
    });
  }

  if (!response.ok) {
    throw new ApiError(502, "Unable to start online payment. Please try again.", {
      reason: "PAYMENT_PROVIDER_ERROR",
    });
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ApiError(502, "Unable to start online payment. Please try again.", {
      reason: "PAYMENT_PROVIDER_ERROR",
    });
  }

  const parsed = razorpayOrderResponseSchema.safeParse(data);
  if (!parsed.success) {
    throw new ApiError(502, "Unable to start online payment. Please try again.", {
      reason: "PAYMENT_PROVIDER_ERROR",
    });
  }

  // Never accept a provider order for a different amount or currency.
  if (parsed.data.amount !== input.amountCents || parsed.data.currency !== input.currency) {
    throw new ApiError(502, "Payment provider returned an unexpected order amount", {
      reason: "PAYMENT_AMOUNT_MISMATCH",
    });
  }

  return parsed.data;
}
