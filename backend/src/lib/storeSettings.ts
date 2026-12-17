import { prisma } from "./prisma";
import { centsToDollars } from "./money";

export const STORE_SETTINGS_ID = 1;
export const MAX_IMPORT_DUTY_RATE_BPS = 10_000; // 100.00%

export type StoreSettingsRecord = {
  id: number;
  shippingFeeCents: number;
  importDutyRateBps: number;
  configured: boolean;
  sellerLegalName: string | null;
  sellerAddress: string | null;
  sellerGstin: string | null;
  sellerIec: string | null;
  sellerLutReference: string | null;
  sellerCountryOfOrigin: string;
  createdAt: Date;
  updatedAt: Date;
};

export function formatBpsPercent(rateBps: number): string {
  return centsToDollars(rateBps);
}

/**
 * Import duty is a percentage of the merchandise subtotal, rounded to the
 * nearest cent using integer cents math only.
 */
export function calculateImportDutyCents(subtotalCents: number, rateBps: number): number {
  if (!Number.isInteger(subtotalCents) || subtotalCents < 0) {
    throw new Error("Invalid subtotal");
  }
  if (!Number.isInteger(rateBps) || rateBps < 0) {
    throw new Error("Invalid import duty rate");
  }
  return Math.round((subtotalCents * rateBps) / 10_000);
}

export type SellerDetails = {
  sellerLegalName: string | null;
  sellerAddress: string | null;
  sellerGstin: string | null;
  sellerIec: string | null;
  sellerLutReference: string | null;
  sellerCountryOfOrigin: string;
};

export function missingSellerDetailLabels(settings: SellerDetails): string[] {
  const missing: string[] = [];
  if (!settings.sellerLegalName?.trim()) missing.push("legal name");
  if (!settings.sellerAddress?.trim()) missing.push("address");
  if (!settings.sellerGstin?.trim()) missing.push("GSTIN");
  if (!settings.sellerIec?.trim()) missing.push("IEC");
  if (!settings.sellerLutReference?.trim()) missing.push("LUT reference");
  if (!settings.sellerCountryOfOrigin?.trim()) missing.push("country of origin");
  return missing;
}

export function isSellerDetailsComplete(settings: SellerDetails): boolean {
  return missingSellerDetailLabels(settings).length === 0;
}

export async function getStoreSettings(): Promise<StoreSettingsRecord> {
  return prisma.storeSettings.upsert({
    where: { id: STORE_SETTINGS_ID },
    update: {},
    create: { id: STORE_SETTINGS_ID },
  });
}

export type UpdateStoreSettingsInput = {
  shippingFeeCents: number;
  importDutyRateBps: number;
  sellerLegalName?: string | null;
  sellerAddress?: string | null;
  sellerGstin?: string | null;
  sellerIec?: string | null;
  sellerLutReference?: string | null;
  sellerCountryOfOrigin?: string;
};

export async function updateStoreSettings(input: UpdateStoreSettingsInput): Promise<StoreSettingsRecord> {
  const sellerUpdate: Partial<SellerDetails> = {};
  if (input.sellerLegalName !== undefined) sellerUpdate.sellerLegalName = input.sellerLegalName;
  if (input.sellerAddress !== undefined) sellerUpdate.sellerAddress = input.sellerAddress;
  if (input.sellerGstin !== undefined) sellerUpdate.sellerGstin = input.sellerGstin;
  if (input.sellerIec !== undefined) sellerUpdate.sellerIec = input.sellerIec;
  if (input.sellerLutReference !== undefined) sellerUpdate.sellerLutReference = input.sellerLutReference;
  if (input.sellerCountryOfOrigin !== undefined) sellerUpdate.sellerCountryOfOrigin = input.sellerCountryOfOrigin;

  return prisma.storeSettings.upsert({
    where: { id: STORE_SETTINGS_ID },
    update: {
      shippingFeeCents: input.shippingFeeCents,
      importDutyRateBps: input.importDutyRateBps,
      configured: true,
      ...sellerUpdate,
    },
    create: {
      id: STORE_SETTINGS_ID,
      shippingFeeCents: input.shippingFeeCents,
      importDutyRateBps: input.importDutyRateBps,
      configured: true,
      sellerLegalName: input.sellerLegalName ?? null,
      sellerAddress: input.sellerAddress ?? null,
      sellerGstin: input.sellerGstin ?? null,
      sellerIec: input.sellerIec ?? null,
      sellerLutReference: input.sellerLutReference ?? null,
      sellerCountryOfOrigin: input.sellerCountryOfOrigin ?? "India",
    },
  });
}

/** Public checkout settings only; seller legal/tax details stay admin-only. */
export function serializePublicStoreSettings(settings: StoreSettingsRecord) {
  return {
    configured: settings.configured,
    shippingFeeCents: settings.shippingFeeCents,
    shippingFeeDollars: centsToDollars(settings.shippingFeeCents),
    importDutyRateBps: settings.importDutyRateBps,
    importDutyPercent: formatBpsPercent(settings.importDutyRateBps),
    updatedAt: settings.updatedAt,
  };
}

export function serializeStoreSettings(settings: StoreSettingsRecord) {
  return {
    configured: settings.configured,
    shippingFeeCents: settings.shippingFeeCents,
    shippingFeeDollars: centsToDollars(settings.shippingFeeCents),
    importDutyRateBps: settings.importDutyRateBps,
    importDutyPercent: formatBpsPercent(settings.importDutyRateBps),
    sellerLegalName: settings.sellerLegalName,
    sellerAddress: settings.sellerAddress,
    sellerGstin: settings.sellerGstin,
    sellerIec: settings.sellerIec,
    sellerLutReference: settings.sellerLutReference,
    sellerCountryOfOrigin: settings.sellerCountryOfOrigin,
    sellerDetailsComplete: isSellerDetailsComplete(settings),
    updatedAt: settings.updatedAt,
  };
}
