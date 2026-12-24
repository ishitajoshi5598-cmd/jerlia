import { afterEach, describe, expect, it, vi } from "vitest";
import { getRazorpayKeys } from "../lib/razorpay";
import {
  getPaymentMode,
  getPaymentProviderName,
  isFakePaymentOrderId,
  isFakePaymentProvider,
} from "../lib/paymentProvider";

describe("Razorpay key mode", () => {
  afterEach(() => vi.unstubAllEnvs());

  function useKey(nodeEnv: string, keyId: string) {
    vi.stubEnv("NODE_ENV", nodeEnv);
    vi.stubEnv("PAYMENT_PROVIDER", "razorpay");
    vi.stubEnv("RAZORPAY_KEY_ID", keyId);
    vi.stubEnv("RAZORPAY_KEY_SECRET", "made-up-secret");
  }

  it("accepts a live key in production only", () => {
    useKey("production", "rzp_live_abc123");
    expect(getRazorpayKeys()?.keyId).toBe("rzp_live_abc123");
    expect(getPaymentMode()).toBe("live");

    for (const nodeEnv of ["development", "test", ""]) {
      useKey(nodeEnv, "rzp_live_abc123");
      expect(getRazorpayKeys()).toBeNull();
      expect(getPaymentMode()).toBe("off");
    }
  });

  it("reports test keys as test payments, also in production", () => {
    for (const nodeEnv of ["development", "production"]) {
      useKey(nodeEnv, "rzp_test_abc123");
      expect(getPaymentMode()).toBe("test");
    }
  });

  it("treats an unknown key as no key", () => {
    useKey("production", "abc123");
    expect(getRazorpayKeys()).toBeNull();
    expect(getPaymentMode()).toBe("off");
  });
});

describe("payment provider selection", () => {
  it("defaults to Razorpay when PAYMENT_PROVIDER is unset or razorpay", () => {
    expect(getPaymentProviderName({ NODE_ENV: "development" } as NodeJS.ProcessEnv)).toBe("razorpay");
    expect(
      getPaymentProviderName({ NODE_ENV: "development", PAYMENT_PROVIDER: "razorpay" } as NodeJS.ProcessEnv)
    ).toBe("razorpay");
    expect(
      getPaymentProviderName({ NODE_ENV: "development", PAYMENT_PROVIDER: "something-else" } as NodeJS.ProcessEnv)
    ).toBe("razorpay");
  });

  it("selects the fake provider only outside production", () => {
    expect(
      getPaymentProviderName({ NODE_ENV: "development", PAYMENT_PROVIDER: "fake" } as NodeJS.ProcessEnv)
    ).toBe("fake");
    expect(isFakePaymentProvider({ NODE_ENV: "test", PAYMENT_PROVIDER: "fake" } as NodeJS.ProcessEnv)).toBe(true);
    expect(isFakePaymentProvider({ NODE_ENV: "development", PAYMENT_PROVIDER: " FAKE " } as NodeJS.ProcessEnv)).toBe(
      true
    );

    expect(
      getPaymentProviderName({ NODE_ENV: "production", PAYMENT_PROVIDER: "fake" } as NodeJS.ProcessEnv)
    ).toBe("razorpay");
    expect(isFakePaymentProvider({ NODE_ENV: "production", PAYMENT_PROVIDER: "fake" } as NodeJS.ProcessEnv)).toBe(
      false
    );
  });

  it("recognizes fake provider order ids", () => {
    expect(isFakePaymentOrderId("fake_order_abc123")).toBe(true);
    expect(isFakePaymentOrderId("order_test_00000001")).toBe(false);
  });

  it("refuses to run fake provider helpers when NODE_ENV=production", async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      const fake = await import("../lib/fakePaymentProvider");
      expect(() =>
        fake.createFakePaymentOrder({ amountCents: 1000, currency: "USD", receipt: "JER-TEST" })
      ).toThrow(/disabled in production/i);
      expect(() => fake.createFakePaymentId()).toThrow(/disabled in production/i);
    } finally {
      if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previousNodeEnv;
    }
  });
});
