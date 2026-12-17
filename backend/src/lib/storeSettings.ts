import { prisma } from "./prisma";
import { centsToDollars } from "./money";

export const STORE_SETTINGS_ID = 1;
export const MAX_IMPORT_DUTY_RATE_BPS = 10_000; // 100.00%

export type StoreSettingsRecord = {
  id: number;
  shippingFeeCents: number;
  importDutyRateBps: number;
  configured: boolean;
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

export async function getStoreSettings(): Promise<StoreSettingsRecord> {
  return prisma.storeSettings.upsert({
    where: { id: STORE_SETTINGS_ID },
    update: {},
    create: { id: STORE_SETTINGS_ID },
  });
}

export async function updateStoreSettings(input: {
  shippingFeeCents: number;
  importDutyRateBps: number;
}): Promise<StoreSettingsRecord> {
  return prisma.storeSettings.upsert({
    where: { id: STORE_SETTINGS_ID },
    update: {
      shippingFeeCents: input.shippingFeeCents,
      importDutyRateBps: input.importDutyRateBps,
      configured: true,
    },
    create: {
      id: STORE_SETTINGS_ID,
      shippingFeeCents: input.shippingFeeCents,
      importDutyRateBps: input.importDutyRateBps,
      configured: true,
    },
  });
}

export function serializeStoreSettings(settings: StoreSettingsRecord) {
  return {
    configured: settings.configured,
    shippingFeeCents: settings.shippingFeeCents,
    shippingFeeDollars: centsToDollars(settings.shippingFeeCents),
    importDutyRateBps: settings.importDutyRateBps,
    importDutyPercent: formatBpsPercent(settings.importDutyRateBps),
    updatedAt: settings.updatedAt,
  };
}
