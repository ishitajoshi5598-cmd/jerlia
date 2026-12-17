import { describe, expect, it } from "vitest";
import {
  getPaymentProviderName,
  isFakePaymentOrderId,
  isFakePaymentProvider,
} from "../lib/paymentProvider";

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
