import { useSyncExternalStore } from "react";
import { ENGRAVING_MAX_LENGTH } from "./engraving.ts";
import { readStone, type ChosenStone } from "./stones.ts";
import type { Product } from "./types.ts";

/** The setting a customer has put aside while they choose a stone. */
export type BuildSetting = {
  slug: string;
  metal: string | null;
  purity: string | null;
  /** The cut the customer wants this setting made for. */
  shape: string | null;
};
export type RingBuild = {
  setting: BuildSetting | null;
  stone: ChosenStone | null;
  /** As typed; checked again before it goes in the bag. */
  engraving: string;
};

const STORAGE_KEY = "jerlia_ring_build";
const EMPTY: RingBuild = { setting: null, stone: null, engraving: "" };
const listeners = new Set<() => void>();
let cache: { raw: string | null; build: RingBuild } = { raw: null, build: EMPTY };

export function parseBuild(raw: string | null): RingBuild {
  try {
    const parsed = JSON.parse(raw ?? "null") as Record<string, unknown> | null;
    if (!parsed || typeof parsed !== "object") return EMPTY;
    const setting = parsed.setting as Record<string, unknown> | null | undefined;
    const text = (value: unknown) => (typeof value === "string" && value ? value : null);
    return {
      setting:
        setting && typeof setting.slug === "string" && /^[a-z0-9-]{1,200}$/.test(setting.slug)
          ? {
              slug: setting.slug,
              metal: text(setting.metal),
              purity: text(setting.purity),
              shape: text(setting.shape),
            }
          : null,
      stone: readStone(parsed.stone),
      engraving: (text(parsed.engraving) ?? "").slice(0, ENGRAVING_MAX_LENGTH),
    };
  } catch {
    return EMPTY;
  }
}

function read(): RingBuild {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw !== cache.raw) cache = { raw, build: parseBuild(raw) };
  } catch {
    // Storage can be unavailable in private browsers; keep this visit's ring.
  }
  return cache.build;
}

function notify() {
  listeners.forEach((listener) => listener());
}

function handleStorage(event: StorageEvent) {
  if (event.key === STORAGE_KEY || event.key === null) notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", handleStorage);
  };
}

export function updateBuild(change: Partial<RingBuild>) {
  const build = { ...read(), ...change };
  const raw = JSON.stringify(build);
  try {
    window.localStorage.setItem(STORAGE_KEY, raw);
    cache = { raw, build };
  } catch {
    cache = { raw: cache.raw, build };
  }
  notify();
}

export function clearBuild() {
  updateBuild(EMPTY);
}

export function useRingBuild(): RingBuild {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** The cuts a setting is made for: those the owner ticked, or the ring's own. */
export function shapesForSetting(product: Pick<Product, "shape" | "settingShapes">): string[] {
  if (product.settingShapes?.length) return product.settingShapes;
  return product.shape ? [product.shape] : [];
}

/** The weights a setting lists for itself, or null when it takes any. */
export function caratsForSetting(product: Pick<Product, "optionGroups">): string[] | null {
  const options = product.optionGroups.find((group) => group.kind === "CARAT")?.options ?? [];
  return options.length > 0 ? options.map((option) => option.value) : null;
}

export function stoneFits(
  product: Pick<Product, "shape" | "settingShapes" | "optionGroups">,
  stone: ChosenStone,
): boolean {
  return (
    shapesForSetting(product).includes(stone.shape) &&
    (caratsForSetting(product)?.includes(stone.carat) ?? true)
  );
}

/** The price of the setting in the chosen metal, without a stone, size or engraving. */
export function settingPriceCents(
  product: Pick<Product, "basePrice" | "optionGroups">,
  setting: Pick<BuildSetting, "metal" | "purity">,
): number {
  const chosen: Record<string, string | null> = {
    METAL_COLOUR: setting.metal,
    PURITY: setting.purity,
  };
  return product.optionGroups.reduce((sum, group) => {
    const option = group.options.find((entry) => entry.value === chosen[group.kind]);
    return sum + (option?.priceAdjustment ?? 0);
  }, product.basePrice);
}
