import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { centsToDollars } from "./money";
import {
  DEFAULT_RING_PAGE_SECTIONS,
  parseRingPageSections,
  serializeAdminRingPageSections,
  serializePublicRingPageSections,
  type RingPageSections,
} from "./ringPageSections";

export const STORE_SETTINGS_ID = 1;
export const MAX_IMPORT_DUTY_RATE_BPS = 10_000; // 100.00%

export const TRUST_ICON_KEYS = ["shield", "receipt", "hand", "lock", "truck", "gem"] as const;
export type TrustIcon = (typeof TRUST_ICON_KEYS)[number];

export type TrustItem = {
  icon: TrustIcon;
  label: string;
  enabled: boolean;
};

export const DEFAULT_TRUST_ITEMS: TrustItem[] = [
  { icon: "shield", label: "Insured shipping to the USA", enabled: true },
  { icon: "receipt", label: "Duties included at checkout", enabled: true },
  { icon: "hand", label: "Handcrafted in India", enabled: true },
  { icon: "lock", label: "Secure payment", enabled: true },
];

export const DEFAULT_RETURNS_LINE_TEXT = "Easy returns – see our Returns policy";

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
  engravingPriceCents: number;
  trustItems: unknown;
  returnsLineText: string;
  ringPageSections: unknown;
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

/** Returns the stored trust row, or the defaults when nothing valid is stored. */
export function parseTrustItems(value: unknown): TrustItem[] {
  if (!Array.isArray(value) || value.length !== DEFAULT_TRUST_ITEMS.length) {
    return DEFAULT_TRUST_ITEMS.map((item) => ({ ...item }));
  }
  const parsed: TrustItem[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") return DEFAULT_TRUST_ITEMS.map((item) => ({ ...item }));
    const raw = entry as Record<string, unknown>;
    if (
      typeof raw.icon !== "string" ||
      !(TRUST_ICON_KEYS as readonly string[]).includes(raw.icon) ||
      typeof raw.label !== "string" ||
      raw.label.trim().length === 0 ||
      typeof raw.enabled !== "boolean"
    ) {
      return DEFAULT_TRUST_ITEMS.map((item) => ({ ...item }));
    }
    parsed.push({
      icon: raw.icon as TrustIcon,
      label: raw.label.trim(),
      enabled: raw.enabled,
    });
  }
  return parsed;
}

export function enabledTrustItems(items: TrustItem[]): { icon: TrustIcon; label: string }[] {
  return items.filter((item) => item.enabled).map((item) => ({ icon: item.icon, label: item.label }));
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
  engravingPriceCents?: number;
  trustItems?: TrustItem[];
  returnsLineText?: string;
  ringPageSections?: RingPageSections;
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
      ...(input.engravingPriceCents !== undefined ? { engravingPriceCents: input.engravingPriceCents } : {}),
      ...(input.trustItems !== undefined
        ? { trustItems: input.trustItems as unknown as Prisma.InputJsonValue }
        : {}),
      ...(input.returnsLineText !== undefined ? { returnsLineText: input.returnsLineText } : {}),
      ...(input.ringPageSections !== undefined
        ? { ringPageSections: input.ringPageSections as unknown as Prisma.InputJsonValue }
        : {}),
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
      engravingPriceCents: input.engravingPriceCents ?? 0,
      trustItems: (input.trustItems ?? DEFAULT_TRUST_ITEMS) as unknown as Prisma.InputJsonValue,
      returnsLineText: input.returnsLineText ?? DEFAULT_RETURNS_LINE_TEXT,
      ringPageSections: (input.ringPageSections ?? DEFAULT_RING_PAGE_SECTIONS) as unknown as Prisma.InputJsonValue,
    },
  });
}

/** Public checkout/configurator settings only; seller legal/tax details stay admin-only. */
export function serializePublicStoreSettings(settings: StoreSettingsRecord) {
  return {
    configured: settings.configured,
    shippingFeeCents: settings.shippingFeeCents,
    shippingFeeDollars: centsToDollars(settings.shippingFeeCents),
    importDutyRateBps: settings.importDutyRateBps,
    importDutyPercent: formatBpsPercent(settings.importDutyRateBps),
    engravingPriceCents: settings.engravingPriceCents,
    engravingPriceDollars: centsToDollars(settings.engravingPriceCents),
    trustItems: enabledTrustItems(parseTrustItems(settings.trustItems)),
    returnsLineText: settings.returnsLineText?.trim() || DEFAULT_RETURNS_LINE_TEXT,
    ringPageSections: serializePublicRingPageSections(parseRingPageSections(settings.ringPageSections)),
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
    engravingPriceCents: settings.engravingPriceCents,
    engravingPriceDollars: centsToDollars(settings.engravingPriceCents),
    trustItems: parseTrustItems(settings.trustItems),
    returnsLineText: settings.returnsLineText?.trim() || DEFAULT_RETURNS_LINE_TEXT,
    ringPageSections: serializeAdminRingPageSections(parseRingPageSections(settings.ringPageSections)),
    updatedAt: settings.updatedAt,
  };
}
