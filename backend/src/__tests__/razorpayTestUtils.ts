import { createHmac } from "crypto";
import { vi } from "vitest";

// Obviously fake test-only values. Never real secrets.
export const TEST_RAZORPAY_KEY_ID = "rzp_test_JerliaTestKey1";
export const TEST_RAZORPAY_KEY_SECRET = "test_secret_not_real_1234567890";
export const TEST_RAZORPAY_WEBHOOK_SECRET = "test_webhook_secret_not_real_1234567890";

export function setTestPaymentEnv() {
  process.env.RAZORPAY_KEY_ID = TEST_RAZORPAY_KEY_ID;
  process.env.RAZORPAY_KEY_SECRET = TEST_RAZORPAY_KEY_SECRET;
  process.env.RAZORPAY_WEBHOOK_SECRET = TEST_RAZORPAY_WEBHOOK_SECRET;
}

export function clearTestPaymentEnv() {
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_WEBHOOK_SECRET;
}

export function paymentSignature(
  orderId: string,
  paymentId: string,
  secret: string = TEST_RAZORPAY_KEY_SECRET
): string {
  return createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
}

export function webhookSignature(rawBody: string | Buffer, secret: string = TEST_RAZORPAY_WEBHOOK_SECRET): string {
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

export type RazorpayOrderRequestBody = {
  amount: number;
  currency: string;
  receipt: string;
  notes?: Record<string, string>;
};

export type MockFetchCall = {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: RazorpayOrderRequestBody;
};

/**
 * Stubs global fetch so tests never touch the real Razorpay API. Every order
 * request returns a unique Razorpay order id echoing the requested amount and
 * currency (server code still validates these match).
 */
export function installMockRazorpayFetch() {
  const calls: MockFetchCall[] = [];
  let counter = 0;

  const fetchMock = vi.fn(async (input: unknown, init?: { method?: string; headers?: Record<string, string>; body?: string }) => {
    const url = String(input);
    if (url !== "https://api.razorpay.com/v1/orders") {
      throw new Error(`Unexpected network request in tests: ${url}`);
    }
    const body = JSON.parse(String(init?.body ?? "{}")) as RazorpayOrderRequestBody;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: init?.headers ?? {},
      body,
    });
    counter += 1;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        id: `order_test_${String(counter).padStart(8, "0")}`,
        amount: body.amount,
        currency: body.currency,
        receipt: body.receipt,
        status: "created",
      }),
    };
  });

  vi.stubGlobal("fetch", fetchMock);

  return {
    calls,
    fetchMock,
    reset() {
      calls.length = 0;
      counter = 0;
      fetchMock.mockClear();
    },
  };
}
