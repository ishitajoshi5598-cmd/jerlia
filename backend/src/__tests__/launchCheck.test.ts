import { describe, expect, it } from "vitest";
import {
  checkLaunchDbState,
  checkLaunchEnv,
  checkUploadFiles,
  formatLaunchCheck,
  hasLaunchCheckFailures,
  isDemoShopFileName,
  isTestSellerValue,
  runLaunchChecks,
  type LaunchCheckDbState,
  type LaunchCheckEnv,
} from "../lib/launchCheck";

function goodEnv(): LaunchCheckEnv {
  return {
    PAYMENT_PROVIDER: "razorpay",
    RAZORPAY_KEY_ID: "rzp_live_123",
    RAZORPAY_KEY_SECRET: "razorpay-secret-value",
    RAZORPAY_WEBHOOK_SECRET: "webhook-secret-value",
    SMTP_HOST: "smtp.example.com",
    SMTP_USER: "mailer-user",
    SMTP_PASSWORD: "smtp-password-value",
    MAIL_FROM: "Jerlia <orders@jerlia.com>",
    STORE_ALERT_EMAIL: "alerts@jerlia.com",
    TRACKING_LINK_SECRET: "tracking-secret-value-0123456789abcdef",
    SITE_URL: "https://jerlia.com",
    DEMO_MODE: "false",
    SITE_INDEXABLE: "true",
  };
}

function goodDb(): LaunchCheckDbState {
  return {
    demoProductNames: [],
    demoImageUrls: [],
    svgImageProducts: [],
    sellerDetails: {
      sellerLegalName: "Jerlia Jewels Private Limited",
      sellerAddress: "1 Ring Road, Mumbai 400001, India",
      sellerGstin: "27AAACJ1234K1Z9",
      sellerIec: "AAACJ1234K",
      sellerLutReference: "AD2704231234567",
    },
    policyPages: [
      { slug: "contact", content: "Write to care@jerlia.com for help." },
      { slug: "returns", content: "Returns are accepted within 30 days." },
    ],
  };
}

describe("launch check", () => {
  it("passes a clean launch environment", () => {
    const items = checkLaunchEnv(goodEnv());
    expect(items.every((item) => item.ok)).toBe(true);
    expect(hasLaunchCheckFailures(items)).toBe(false);
  });

  it("fails when the payment provider or Razorpay keys are missing", () => {
    const items = checkLaunchEnv({ ...goodEnv(), PAYMENT_PROVIDER: "fake", RAZORPAY_KEY_SECRET: "" });
    const failed = items.filter((item) => !item.ok).map((item) => item.label);
    expect(failed).toContain("PAYMENT_PROVIDER is razorpay");
    expect(failed).toContain("RAZORPAY_KEY_SECRET is set");
  });

  it("fails on a test key and while search engines are kept out", () => {
    const items = checkLaunchEnv({ ...goodEnv(), RAZORPAY_KEY_ID: "rzp_test_123", SITE_INDEXABLE: "false" });
    const failed = items.filter((item) => !item.ok).map((item) => item.label);
    expect(failed).toEqual([
      "RAZORPAY_KEY_ID is a live key",
      "Search engines may list the site (SITE_INDEXABLE=true)",
    ]);
  });

  it("fails when required mail, tracking or alert settings are missing", () => {
    const items = checkLaunchEnv({
      ...goodEnv(),
      SMTP_HOST: "",
      SMTP_USER: "",
      SMTP_PASSWORD: "",
      MAIL_FROM: "",
      STORE_ALERT_EMAIL: "",
      TRACKING_LINK_SECRET: "",
    });
    const failed = items.filter((item) => !item.ok).map((item) => item.label);
    for (const key of [
      "SMTP_HOST",
      "SMTP_USER",
      "SMTP_PASSWORD",
      "MAIL_FROM",
      "STORE_ALERT_EMAIL",
      "TRACKING_LINK_SECRET",
    ]) {
      expect(failed).toContain(`${key} is set`);
    }
  });

  it("requires SITE_URL to be https", () => {
    expect(checkLaunchEnv({ ...goodEnv(), SITE_URL: "http://jerlia.com" }).some((item) => !item.ok)).toBe(true);
    expect(checkLaunchEnv({ ...goodEnv(), SITE_URL: "not a url" }).some((item) => !item.ok)).toBe(true);
    expect(checkLaunchEnv(goodEnv()).some((item) => !item.ok)).toBe(false);
  });

  it("fails while ADMIN_PASSWORD is set and while the demo banner is on", () => {
    const items = checkLaunchEnv({ ...goodEnv(), ADMIN_PASSWORD: "admin-password-value", DEMO_MODE: "true" });
    const admin = items.find((item) => item.label === "ADMIN_PASSWORD is not set");
    expect(admin?.ok).toBe(false);
    expect(admin?.detail).toMatch(/remove ADMIN_PASSWORD/i);
    expect(items.find((item) => item.label.startsWith("Demo banner"))?.ok).toBe(false);

    const demoDefault = checkLaunchEnv({ ...goodEnv(), DEMO_MODE: undefined });
    expect(demoDefault.find((item) => item.label.startsWith("Demo banner"))?.ok).toBe(true);
  });

  it("never prints secret values", () => {
    const env = goodEnv();
    const output = formatLaunchCheck(checkLaunchEnv(env));
    for (const value of [env.RAZORPAY_KEY_SECRET, env.RAZORPAY_WEBHOOK_SECRET, env.SMTP_PASSWORD, env.TRACKING_LINK_SECRET]) {
      expect(value && output.includes(value)).toBe(false);
    }
    const withAdminPassword = formatLaunchCheck(checkLaunchEnv({ ...env, ADMIN_PASSWORD: "admin-password-value" }));
    expect(withAdminPassword.includes("admin-password-value")).toBe(false);
  });

  it("passes a clean database state", () => {
    const items = checkLaunchDbState(goodDb());
    expect(items.every((item) => item.ok)).toBe(true);
  });

  it("fails on demo products, demo-shop images and SVG placeholders", () => {
    const items = checkLaunchDbState({
      ...goodDb(),
      demoProductNames: ["DEMO – Cameo Ring"],
      demoImageUrls: ["/uploads/demo-shop-01-1.jpg"],
      svgImageProducts: [{ productName: "Alpha Ring", imageUrl: "/images/rings/alpha-1.svg" }],
    });
    const failed = items.filter((item) => !item.ok).map((item) => item.label);
    expect(failed).toContain("No active product whose name starts with DEMO");
    expect(failed).toContain("No demo-shop-* product images");
    expect(failed).toContain("No /images/rings/*.svg placeholders on active products");
  });

  it("fails when seller details are test data", () => {
    const withTestText = checkLaunchDbState({
      ...goodDb(),
      sellerDetails: { ...goodDb().sellerDetails!, sellerLegalName: "TEST Jewels Pvt Ltd" },
    });
    expect(withTestText.find((item) => item.label.includes('"TEST"'))?.ok).toBe(false);

    const withSampleGstin = checkLaunchDbState({
      ...goodDb(),
      sellerDetails: { ...goodDb().sellerDetails!, sellerGstin: "27ABCDE1234F1Z5" },
    });
    expect(withSampleGstin.find((item) => item.label.includes("GSTIN"))?.ok).toBe(false);

    const withSampleIec = checkLaunchDbState({
      ...goodDb(),
      sellerDetails: { ...goodDb().sellerDetails!, sellerIec: "1234567890" },
    });
    expect(withSampleIec.find((item) => item.label.includes("IEC"))?.ok).toBe(false);

    const withSampleLut = checkLaunchDbState({
      ...goodDb(),
      sellerDetails: { ...goodDb().sellerDetails!, sellerLutReference: "LUT-TEST-001" },
    });
    expect(withSampleLut.find((item) => item.label.includes("LUT"))?.ok).toBe(false);

    const missingSettings = checkLaunchDbState({ ...goodDb(), sellerDetails: null });
    expect(missingSettings.find((item) => item.label.includes('"TEST"'))?.ok).toBe(false);
  });

  it("fails when any seller detail is blank or missing", () => {
    const label = "Seller details are all filled in";
    const find = (sellerDetails: LaunchCheckDbState["sellerDetails"]) =>
      checkLaunchDbState({ ...goodDb(), sellerDetails }).find((item) => item.label === label);

    expect(find(goodDb().sellerDetails)?.ok).toBe(true);
    for (const field of [
      "sellerLegalName",
      "sellerAddress",
      "sellerGstin",
      "sellerIec",
      "sellerLutReference",
    ] as const) {
      for (const blank of [null, "", "   "]) {
        const item = find({ ...goodDb().sellerDetails!, [field]: blank });
        expect(item?.ok).toBe(false);
        expect(item?.detail).toContain(field);
      }
    }
    expect(find(null)?.ok).toBe(false);
  });

  it("recognises made-up PAN-based IEC and GSTIN values", () => {
    for (const fake of ["AAAAA0000A", "zzzzz0000z", "ABCDE1234F", "24AAAAA0000A1Z5"]) {
      expect(isTestSellerValue(fake)).toBe(true);
    }
    expect(isTestSellerValue("AAACJ1234K")).toBe(false);
  });

  it("fails while a policy page still has a gap to fill in", () => {
    const items = checkLaunchDbState({
      ...goodDb(),
      policyPages: [{ slug: "contact", content: "care@jerlia.com\n[ADD: full business address]" }],
    });
    expect(items.filter((item) => !item.ok).map((item) => item.label)).toEqual([
      "No policy page still has an [ADD: ...] gap",
    ]);
  });

  it("fails on draft policy pages and a contact page without an email", () => {
    const drafts = checkLaunchDbState({
      ...goodDb(),
      policyPages: [
        { slug: "terms", content: "[DRAFT - REVIEW WITH LAWYER] Terms outline" },
        { slug: "contact", content: "Contact us at care@jerlia.com." },
      ],
    });
    expect(drafts.find((item) => item.label.includes("DRAFT"))?.ok).toBe(false);

    const noEmail = checkLaunchDbState({
      ...goodDb(),
      policyPages: [{ slug: "contact", content: "Contact us during business hours." }],
    });
    expect(noEmail.find((item) => item.label === "Contact page has an email address")?.ok).toBe(false);

    const noContactPage = checkLaunchDbState({
      ...goodDb(),
      policyPages: [{ slug: "returns", content: "Returns within 30 days." }],
    });
    expect(noContactPage.find((item) => item.label === "Contact page has an email address")?.ok).toBe(false);
  });

  it("fails when demo-shop upload files remain", () => {
    expect(isDemoShopFileName("/uploads/demo-shop-01-1.jpg")).toBe(true);
    expect(isDemoShopFileName("DEMO-SHOP-02-3-1200w.webp")).toBe(true);
    expect(isDemoShopFileName("ring-photo.jpg")).toBe(false);
    expect(checkUploadFiles(["demo-shop-01-1.jpg", "ring-photo.jpg"])[0].ok).toBe(false);
    expect(checkUploadFiles(["ring-photo.jpg"])[0].ok).toBe(true);
  });

  it("summarises PASS/FAIL lines and the result count", () => {
    const items = runLaunchChecks({
      env: goodEnv(),
      db: goodDb(),
      uploadFiles: ["demo-shop-01-1.jpg"],
    });
    const output = formatLaunchCheck(items);
    expect(output).toMatch(/^PASS {2}/);
    expect(output).toMatch(/^FAIL {2}No demo-shop-\* upload files/m);
    expect(output).toMatch(new RegExp(`RESULT: ${items.length - 1} PASS, 1 FAIL`));
    expect(hasLaunchCheckFailures(items)).toBe(true);
    expect(isTestSellerValue("27AAACJ1234K1Z9")).toBe(false);
  });
});
