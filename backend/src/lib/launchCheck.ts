/**
 * Pre-launch checks. Every check is a pure function over a plain snapshot
 * (environment variables, a small database state and the uploads file list)
 * so it can be tested without a real database. Secret VALUES are never
 * returned, logged or formatted: checks only report presence/absence.
 */

export type LaunchCheckItem = {
  /** Human-readable check name. Never contains a secret value. */
  label: string;
  ok: boolean;
  /** Extra context that is safe to print (counts, slugs, field names). */
  detail?: string;
};

export type LaunchCheckEnv = {
  PAYMENT_PROVIDER?: string;
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  RAZORPAY_WEBHOOK_SECRET?: string;
  SMTP_HOST?: string;
  SMTP_USER?: string;
  SMTP_PASSWORD?: string;
  MAIL_FROM?: string;
  STORE_ALERT_EMAIL?: string;
  TRACKING_LINK_SECRET?: string;
  SITE_URL?: string;
  ADMIN_PASSWORD?: string;
  DEMO_MODE?: string;
  SITE_INDEXABLE?: string;
};

export type LaunchCheckSellerDetails = {
  sellerLegalName: string | null;
  sellerAddress: string | null;
  sellerGstin: string | null;
  sellerIec: string | null;
  sellerLutReference: string | null;
};

export type LaunchCheckDbState = {
  /** Names of active products whose name starts with "DEMO". */
  demoProductNames: string[];
  /** ProductImage URLs whose file name starts with "demo-shop-". */
  demoImageUrls: string[];
  /** Active products still using a bundled /images/rings/*.svg placeholder. */
  svgImageProducts: { productName: string; imageUrl: string }[];
  sellerDetails: LaunchCheckSellerDetails | null;
  policyPages: { slug: string; content: string }[];
};

export type LaunchCheckInput = {
  env: LaunchCheckEnv;
  db: LaunchCheckDbState;
  uploadFiles: string[];
};

/** Sample/placeholder seller tax values that must never reach production. */
export const KNOWN_TEST_SELLER_VALUES = [
  "27ABCDE1234F1Z5", // sample GSTIN used throughout the test suite
  "27AAAAA0000A1Z5", // common GSTIN placeholder
  "22AAAAA0000A1Z5",
  "1234567890", // IEC placeholder
  "0000000000",
] as const;

const TEST_VALUE_MARKERS = /(TEST|SAMPLE|DUMMY|PLACEHOLDER|EXAMPLE|XXXX|0000000)/;

/**
 * Made-up PAN shapes. An IEC is a PAN and a GSTIN contains one, so both are
 * covered: one letter repeated five times plus 0000 (AAAAA0000A), or the
 * widely used ABCDE1234F sample.
 */
const FAKE_PAN = /([A-Z])\1{4}0000[A-Z]|ABCDE1234F/;

export function isTestSellerValue(value: string | null | undefined): boolean {
  const normalized = (value ?? "").trim().toUpperCase();
  if (!normalized) return false;
  if (TEST_VALUE_MARKERS.test(normalized)) return true;
  const compact = normalized.replace(/[^A-Z0-9]/g, "");
  if (FAKE_PAN.test(compact)) return true;
  return KNOWN_TEST_SELLER_VALUES.some((known) => compact === known);
}

export function isDemoShopFileName(value: string): boolean {
  const fileName = value.split(/[\\/]/).pop() ?? "";
  return fileName.toLowerCase().startsWith("demo-shop-");
}

const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

function present(value: string | undefined): boolean {
  return Boolean(value && value.trim());
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export function checkLaunchEnv(env: LaunchCheckEnv): LaunchCheckItem[] {
  const items: LaunchCheckItem[] = [];
  const provider = env.PAYMENT_PROVIDER?.trim().toLowerCase() ?? "";

  items.push({
    label: "PAYMENT_PROVIDER is razorpay",
    ok: provider === "razorpay",
    detail: provider === "razorpay" ? undefined : provider === "fake" ? "currently fake" : "currently not set to razorpay",
  });

  for (const key of [
    "RAZORPAY_KEY_ID",
    "RAZORPAY_KEY_SECRET",
    "RAZORPAY_WEBHOOK_SECRET",
    "SMTP_HOST",
    "SMTP_USER",
    "SMTP_PASSWORD",
    "MAIL_FROM",
    "STORE_ALERT_EMAIL",
    "TRACKING_LINK_SECRET",
  ] as const) {
    items.push({ label: `${key} is set`, ok: present(env[key]) });
  }

  const liveKey = env.RAZORPAY_KEY_ID?.trim().startsWith("rzp_live_") ?? false;
  items.push({
    label: "RAZORPAY_KEY_ID is a live key",
    ok: liveKey,
    detail: liveKey ? undefined : "without a live key no real payment can be taken",
  });

  const siteUrl = env.SITE_URL?.trim() ?? "";
  items.push({
    label: "SITE_URL is an https URL",
    ok: isHttpsUrl(siteUrl),
    detail: siteUrl ? undefined : "SITE_URL is empty",
  });

  items.push({
    label: "ADMIN_PASSWORD is not set",
    ok: !present(env.ADMIN_PASSWORD),
    detail: present(env.ADMIN_PASSWORD) ? "remove ADMIN_PASSWORD after the admin account exists" : undefined,
  });

  const demoMode = env.DEMO_MODE?.trim().toLowerCase() === "true";
  items.push({
    label: "Demo banner is disabled (DEMO_MODE is not true)",
    ok: !demoMode,
    detail: demoMode ? "DEMO_MODE=true" : undefined,
  });

  const indexable = env.SITE_INDEXABLE?.trim().toLowerCase() === "true";
  items.push({
    label: "Search engines may list the site (SITE_INDEXABLE=true)",
    ok: indexable,
    detail: indexable ? undefined : "Google is told to stay away",
  });

  return items;
}

export function checkLaunchDbState(db: LaunchCheckDbState): LaunchCheckItem[] {
  const items: LaunchCheckItem[] = [];

  items.push({
    label: "No active product whose name starts with DEMO",
    ok: db.demoProductNames.length === 0,
    detail: db.demoProductNames.length > 0 ? `${db.demoProductNames.length} active, e.g. "${db.demoProductNames[0]}"` : undefined,
  });

  items.push({
    label: "No demo-shop-* product images",
    ok: db.demoImageUrls.length === 0,
    detail: db.demoImageUrls.length > 0 ? `${db.demoImageUrls.length} found, e.g. ${db.demoImageUrls[0]}` : undefined,
  });

  items.push({
    label: "No /images/rings/*.svg placeholders on active products",
    ok: db.svgImageProducts.length === 0,
    detail:
      db.svgImageProducts.length > 0
        ? `${db.svgImageProducts.length} found, e.g. "${db.svgImageProducts[0].productName}" uses ${db.svgImageProducts[0].imageUrl}`
        : undefined,
  });

  const seller = db.sellerDetails;
  const sellerFields: [string, string | null][] = seller
    ? [
        ["sellerLegalName", seller.sellerLegalName],
        ["sellerAddress", seller.sellerAddress],
        ["sellerGstin", seller.sellerGstin],
        ["sellerIec", seller.sellerIec],
        ["sellerLutReference", seller.sellerLutReference],
      ]
    : [];
  const blankFields = sellerFields.filter(([, value]) => !value?.trim()).map(([field]) => field);
  items.push({
    label: "Seller details are all filled in",
    ok: seller !== null && blankFields.length === 0,
    detail:
      seller === null
        ? "StoreSettings row is missing"
        : blankFields.length > 0
          ? `blank: ${blankFields.join(", ")}`
          : undefined,
  });

  const testFields = sellerFields
    .filter(([, value]) => /TEST/i.test(value ?? ""))
    .map(([field]) => field);
  items.push({
    label: 'Seller fields do not contain "TEST"',
    ok: seller !== null && testFields.length === 0,
    detail:
      seller === null
        ? "StoreSettings row is missing"
        : testFields.length > 0
          ? `contains TEST in: ${testFields.join(", ")}`
          : undefined,
  });

  const testTaxFields = seller
    ? ([
        ["GSTIN", seller.sellerGstin],
        ["IEC", seller.sellerIec],
        ["LUT reference", seller.sellerLutReference],
      ] as const)
        .filter(([, value]) => isTestSellerValue(value))
        .map(([field]) => field)
    : [];
  items.push({
    label: "GSTIN / IEC / LUT are not test values",
    ok: testTaxFields.length === 0,
    detail: testTaxFields.length > 0 ? `looks like a test value: ${testTaxFields.join(", ")}` : undefined,
  });

  const draftPages = db.policyPages.filter((page) => /DRAFT|REVIEW WITH LAWYER/i.test(page.content));
  items.push({
    label: 'No policy page contains "DRAFT" or "REVIEW WITH LAWYER"',
    ok: draftPages.length === 0,
    detail: draftPages.length > 0 ? `pages: ${draftPages.map((page) => page.slug).join(", ")}` : undefined,
  });

  const unfilledPages = db.policyPages.filter((page) => /\[ADD\b/i.test(page.content));
  items.push({
    label: "No policy page still has an [ADD: ...] gap",
    ok: unfilledPages.length === 0,
    detail: unfilledPages.length > 0 ? `pages: ${unfilledPages.map((page) => page.slug).join(", ")}` : undefined,
  });

  const contactPage = db.policyPages.find((page) => page.slug === "contact");
  const contactHasEmail = Boolean(contactPage && EMAIL_PATTERN.test(contactPage.content));
  items.push({
    label: "Contact page has an email address",
    ok: contactHasEmail,
    detail: contactPage ? undefined : "contact policy page is missing",
  });

  return items;
}

export function checkUploadFiles(uploadFiles: string[]): LaunchCheckItem[] {
  const demoFiles = uploadFiles.filter((file) => isDemoShopFileName(file));
  return [
    {
      label: "No demo-shop-* upload files",
      ok: demoFiles.length === 0,
      detail: demoFiles.length > 0 ? `${demoFiles.length} found, e.g. ${demoFiles[0]}` : undefined,
    },
  ];
}

export function runLaunchChecks(input: LaunchCheckInput): LaunchCheckItem[] {
  return [...checkLaunchEnv(input.env), ...checkLaunchDbState(input.db), ...checkUploadFiles(input.uploadFiles)];
}

export function hasLaunchCheckFailures(items: LaunchCheckItem[]): boolean {
  return items.some((item) => !item.ok);
}

export function formatLaunchCheck(items: LaunchCheckItem[]): string {
  const failed = items.filter((item) => !item.ok).length;
  return [
    ...items.map((item) => `${item.ok ? "PASS" : "FAIL"}  ${item.label}${item.detail ? ` (${item.detail})` : ""}`),
    "",
    `RESULT: ${items.length - failed} PASS, ${failed} FAIL`,
  ].join("\n");
}
