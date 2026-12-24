import { API_BASE } from "./apiBase";
import type { PublicRingPageSections } from "./ringPageTypes";

export type PaymentProvider = "razorpay" | "fake";

export type TrustIcon = "shield" | "receipt" | "hand" | "lock" | "truck" | "gem";

export type PublicTrustItem = { icon: TrustIcon; label: string };

export type StoreSettings = {
  configured: boolean;
  shippingFeeCents: number;
  shippingFeeDollars: string;
  importDutyRateBps: number;
  importDutyPercent: string;
  engravingPriceCents: number;
  engravingPriceDollars: string;
  trustItems: PublicTrustItem[];
  returnsLineText: string;
  ringPageSections: PublicRingPageSections;
  onlinePaymentAvailable: boolean;
  paymentProvider: PaymentProvider;
  paymentMode: PaymentMode;
  stockReservationMinutes: number;
};

/** fake: built-in test screen. off: no usable Razorpay keys. */
export type PaymentMode = "fake" | "off" | "test" | "live";

export async function fetchStoreSettings(): Promise<StoreSettings> {
  const res = await fetch(`${API_BASE}/api/settings`);
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.settings) {
    throw new Error(body?.error || "Unable to load checkout settings.");
  }
  return body.settings as StoreSettings;
}

/** Mirrors the server's integer math: percentage in basis points of subtotal. */
export function calculateImportDutyCents(subtotalCents: number, rateBps: number): number {
  return Math.round((subtotalCents * rateBps) / 10_000);
}
