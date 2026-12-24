import { describe, expect, it } from "vitest";
import { getProductionEnvErrors, ProductionEnvError, assertProductionEnv, DEV_DATABASE_PASSWORD } from "../lib/productionEnv";

const validEnv = {
  NODE_ENV: "production",
  POSTGRES_USER: "jerlia",
  POSTGRES_PASSWORD: "a-strong-production-password-123",
  POSTGRES_DB: "jerlia",
  DATABASE_URL: "postgresql://jerlia:a-strong-production-password-123@db:5432/jerlia?schema=public",
  FRONTEND_URL: "https://shop.jerlia.test",
  ADMIN_EMAIL: "admin@jerlia.test",
  ADMIN_PASSWORD: "another-strong-admin-password",
  TRACKING_LINK_SECRET: "production-tracking-signing-key-0123456789abcdef",
};

describe("production environment validation", () => {
  it("accepts strong production values", () => {
    expect(getProductionEnvErrors(validEnv as NodeJS.ProcessEnv)).toEqual([]);
    expect(() => assertProductionEnv(validEnv as NodeJS.ProcessEnv)).not.toThrow();
  });

  it("requires a strong TRACKING_LINK_SECRET and refuses placeholders", () => {
    const missing = getProductionEnvErrors({
      ...validEnv,
      TRACKING_LINK_SECRET: "",
    } as NodeJS.ProcessEnv);
    expect(missing).toContain("TRACKING_LINK_SECRET is required");

    const shortSecret = "too-short-secret";
    const short = getProductionEnvErrors({
      ...validEnv,
      TRACKING_LINK_SECRET: shortSecret,
    } as NodeJS.ProcessEnv);
    expect(short).toContain("TRACKING_LINK_SECRET must be at least 32 characters");
    expect(short.join("\n")).not.toContain(shortSecret);

    const placeholder = getProductionEnvErrors({
      ...validEnv,
      TRACKING_LINK_SECRET: "change-me-tracking-secret-0123456789abcdef",
    } as NodeJS.ProcessEnv);
    expect(placeholder).toContain("TRACKING_LINK_SECRET must not use a placeholder value");
  });

  it("refuses missing database secrets", () => {
    const errors = getProductionEnvErrors({ ...validEnv, POSTGRES_PASSWORD: "" } as NodeJS.ProcessEnv);
    expect(errors).toContain("POSTGRES_PASSWORD is required");
  });

  it("refuses the development password in POSTGRES_PASSWORD and DATABASE_URL", () => {
    const errors = getProductionEnvErrors({
      ...validEnv,
      POSTGRES_PASSWORD: DEV_DATABASE_PASSWORD,
      DATABASE_URL: `postgresql://jerlia:${DEV_DATABASE_PASSWORD}@db:5432/jerlia?schema=public`,
    } as NodeJS.ProcessEnv);
    expect(errors).toContain("POSTGRES_PASSWORD must not use the development password");
    expect(errors).toContain("DATABASE_URL must not use the development password");
  });

  it("refuses a DATABASE_URL password that does not match POSTGRES_PASSWORD", () => {
    const errors = getProductionEnvErrors({
      ...validEnv,
      DATABASE_URL: "postgresql://jerlia:different-password-12345@db:5432/jerlia?schema=public",
    } as NodeJS.ProcessEnv);
    expect(errors).toContain("DATABASE_URL password must match POSTGRES_PASSWORD");
  });

  it("rejects missing FRONTEND_URL and invalid SITE_URL", () => {
    const errors = getProductionEnvErrors({
      ...validEnv,
      FRONTEND_URL: "",
      SITE_URL: "not-a-url",
    } as NodeJS.ProcessEnv);
    expect(errors).toContain("FRONTEND_URL is required");
    expect(errors).toContain("SITE_URL is not a valid URL");
  });

  it("refuses placeholder values from the example file", () => {
    const errors = getProductionEnvErrors({
      ...validEnv,
      DATABASE_URL: "postgresql://jerlia:YOUR_DB_PASSWORD@db:5432/jerlia?schema=public",
      FRONTEND_URL: "https://your-domain.example",
    } as NodeJS.ProcessEnv);
    expect(errors.some((e) => e.includes("placeholder"))).toBe(true);
    expect(errors.some((e) => e.includes("FRONTEND_URL"))).toBe(true);
  });

  it("refuses the development-only fake payment provider in production", () => {
    const fakeErrors = getProductionEnvErrors({
      ...validEnv,
      PAYMENT_PROVIDER: "fake",
    } as NodeJS.ProcessEnv);
    expect(fakeErrors).toContain("PAYMENT_PROVIDER=fake is not allowed in production");
    expect(() =>
      assertProductionEnv({ ...validEnv, PAYMENT_PROVIDER: "fake" } as NodeJS.ProcessEnv)
    ).toThrow(ProductionEnvError);

    // Case/whitespace variants are refused too.
    expect(
      getProductionEnvErrors({ ...validEnv, PAYMENT_PROVIDER: " FAKE " } as NodeJS.ProcessEnv)
    ).toContain("PAYMENT_PROVIDER=fake is not allowed in production");

    expect(
      getProductionEnvErrors({ ...validEnv, PAYMENT_PROVIDER: "razorpay" } as NodeJS.ProcessEnv)
    ).toEqual([]);
    expect(
      getProductionEnvErrors({ ...validEnv, PAYMENT_PROVIDER: "unknown" } as NodeJS.ProcessEnv)
    ).toContain("PAYMENT_PROVIDER must be razorpay in production");
  });

  it("accepts Razorpay test and live keys and rejects incomplete or unknown keys without leaking values", () => {
    expect(
      getProductionEnvErrors({
        ...validEnv,
        RAZORPAY_KEY_ID: "rzp_test_abc123",
        RAZORPAY_KEY_SECRET: "razorpay-secret-value-123",
        RAZORPAY_WEBHOOK_SECRET: "webhook-secret-value-123",
      } as NodeJS.ProcessEnv)
    ).toEqual([]);

    const liveSecret = "live-secret-should-not-leak-123";
    const liveErrors = getProductionEnvErrors({
      ...validEnv,
      RAZORPAY_KEY_ID: "rzp_live_abc123",
      RAZORPAY_KEY_SECRET: liveSecret,
    } as NodeJS.ProcessEnv);
    expect(liveErrors).toEqual(["RAZORPAY_WEBHOOK_SECRET is required with a live Razorpay key"]);
    expect(
      getProductionEnvErrors({
        ...validEnv,
        RAZORPAY_KEY_ID: "rzp_live_abc123",
        RAZORPAY_KEY_SECRET: liveSecret,
        RAZORPAY_WEBHOOK_SECRET: "webhook-secret-value-123",
      } as NodeJS.ProcessEnv)
    ).toEqual([]);
    expect(
      getProductionEnvErrors({
        ...validEnv,
        RAZORPAY_KEY_ID: "abc123",
        RAZORPAY_KEY_SECRET: liveSecret,
      } as NodeJS.ProcessEnv)
    ).toContain("RAZORPAY_KEY_ID must be a Razorpay key (rzp_test_... or rzp_live_...)");
    expect(liveErrors.join("\n")).not.toContain(liveSecret);

    const incomplete = getProductionEnvErrors({
      ...validEnv,
      RAZORPAY_KEY_SECRET: liveSecret,
    } as NodeJS.ProcessEnv);
    expect(incomplete).toContain("RAZORPAY_KEY_ID is required when RAZORPAY_KEY_SECRET is set");
    expect(incomplete.join("\n")).not.toContain(liveSecret);

    const missingSecret = getProductionEnvErrors({
      ...validEnv,
      RAZORPAY_KEY_ID: "rzp_test_abc123",
    } as NodeJS.ProcessEnv);
    expect(missingSecret).toContain("RAZORPAY_KEY_SECRET is required when RAZORPAY_KEY_ID is set");
  });

  it("accepts optional SMTP settings and validates them when present", () => {
    // SMTP is optional: empty values are allowed and emails fail safely later.
    expect(getProductionEnvErrors({ ...validEnv } as NodeJS.ProcessEnv)).toEqual([]);

    expect(
      getProductionEnvErrors({
        ...validEnv,
        SMTP_HOST: "smtp.example.test",
        SMTP_PORT: "587",
        SMTP_USER: "mailer@example.test",
        SMTP_PASSWORD: "smtp-secret-value-123",
        MAIL_FROM: "Jerlia <orders@example.test>",
        STORE_ALERT_EMAIL: "alerts@example.test",
      } as NodeJS.ProcessEnv)
    ).toEqual([]);

    // Username/password are optional together (for example a local relay),
    // as is the admin alert recipient.
    expect(
      getProductionEnvErrors({
        ...validEnv,
        SMTP_HOST: "smtp.example.test",
        SMTP_PORT: "25",
        MAIL_FROM: "orders@example.test",
      } as NodeJS.ProcessEnv)
    ).toEqual([]);
  });

  it("rejects incomplete or invalid SMTP and alert settings without leaking secrets", () => {
    const hostOnly = getProductionEnvErrors({
      ...validEnv,
      SMTP_HOST: "smtp.example.test",
    } as NodeJS.ProcessEnv);
    expect(hostOnly).toContain("SMTP_PORT is required when SMTP settings are set");
    expect(hostOnly).toContain("MAIL_FROM is required when SMTP settings are set");

    const badPorts = ["0", "65536", "not-a-port", "587.5"];
    for (const SMTP_PORT of badPorts) {
      const errors = getProductionEnvErrors({
        ...validEnv,
        SMTP_HOST: "smtp.example.test",
        SMTP_PORT,
        MAIL_FROM: "orders@example.test",
      } as NodeJS.ProcessEnv);
      expect(errors).toContain("SMTP_PORT must be a whole number between 1 and 65535");
    }

    const secret = "smtp-secret-should-not-leak-123";
    const passwordOnly = getProductionEnvErrors({
      ...validEnv,
      SMTP_PASSWORD: secret,
    } as NodeJS.ProcessEnv);
    expect(passwordOnly).toContain("SMTP_HOST is required when SMTP settings are set");
    expect(passwordOnly).toContain("SMTP_PORT is required when SMTP settings are set");
    expect(passwordOnly).toContain("MAIL_FROM is required when SMTP settings are set");
    expect(passwordOnly).toContain("SMTP_USER is required when SMTP_PASSWORD is set");
    expect(passwordOnly.join("\n")).not.toContain(secret);

    const userOnly = getProductionEnvErrors({
      ...validEnv,
      SMTP_HOST: "smtp.example.test",
      SMTP_PORT: "587",
      MAIL_FROM: "orders@example.test",
      SMTP_USER: "mailer@example.test",
    } as NodeJS.ProcessEnv);
    expect(userOnly).toContain("SMTP_PASSWORD is required when SMTP_USER is set");

    const badAlert = getProductionEnvErrors({
      ...validEnv,
      STORE_ALERT_EMAIL: "not-an-email",
    } as NodeJS.ProcessEnv);
    expect(badAlert).toContain("STORE_ALERT_EMAIL must be a valid email address");
  });

  it("throws a sanitized error that never includes secret values", () => {
    const secret = "super-secret-value-should-not-leak";
    let message = "";
    try {
      assertProductionEnv({
        ...validEnv,
        POSTGRES_PASSWORD: secret.slice(0, 5),
        DATABASE_URL: "postgresql://jerlia:super-secret-value-should-not-leak@db:5432/jerlia",
      } as NodeJS.ProcessEnv);
    } catch (err) {
      expect(err).toBeInstanceOf(ProductionEnvError);
      message = (err as Error).message;
    }
    expect(message).toContain("POSTGRES_PASSWORD");
    expect(message).not.toContain(secret);
  });
});
