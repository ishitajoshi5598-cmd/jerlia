import { createHmac } from "crypto";

function secret(): string {
  return (
    process.env.CUSTOMER_ID_SECRET ??
    process.env.TRACKING_LINK_SECRET ??
    "development-customer-id"
  );
}

/**
 * Opaque, stable customer id derived from the lowercased email. Emails never
 * appear in admin URLs.
 */
export function customerIdFor(email: string): string {
  return createHmac("sha256", secret()).update(email.trim().toLowerCase()).digest("hex").slice(0, 24);
}
