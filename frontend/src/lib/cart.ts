import { readStone, type ChosenStone } from "./stones.ts";
import type { ProductOptionGroupKind } from "./types";

export type SelectedOption = {
  kind: ProductOptionGroupKind;
  value: string;
};

export type CartItemInput = {
  variantId: number;
  /** No size chosen yet: the variant only holds a piece in stock. */
  sizeToConfirm?: boolean;
  quantity: number;
  selectedOptions?: SelectedOption[];
  /** The centre stone chosen for a setting. */
  stone?: ChosenStone | null;
  engravingText?: string | null;
};

export type CartItem = {
  variantId: number;
  sizeToConfirm: boolean;
  quantity: number;
  selectedOptions: SelectedOption[];
  stone: ChosenStone | null;
  engravingText: string | null;
};

const CART_KEY = "jerlia_cart";
export const CART_UPDATED_EVENT = "jerlia:cart-updated";

const OPTION_KINDS: ProductOptionGroupKind[] = ["METAL_COLOUR", "PURITY", "CARAT"];

function normalizeOptions(value: unknown): SelectedOption[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const result: SelectedOption[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as Record<string, unknown>;
    if (typeof raw.kind !== "string" || typeof raw.value !== "string") continue;
    if (!OPTION_KINDS.includes(raw.kind as ProductOptionGroupKind)) continue;
    if (!raw.value.trim() || seen.has(raw.kind)) continue;
    seen.add(raw.kind);
    result.push({ kind: raw.kind as ProductOptionGroupKind, value: raw.value.trim() });
  }
  return result;
}

function normalizeEngraving(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeCartItem(item: CartItemInput): CartItem | null {
  if (!item || typeof item !== "object") return null;
  if (
    typeof item.variantId !== "number" ||
    !Number.isInteger(item.variantId) ||
    item.variantId <= 0 ||
    typeof item.quantity !== "number" ||
    !Number.isInteger(item.quantity) ||
    item.quantity <= 0
  ) {
    return null;
  }
  return {
    variantId: item.variantId,
    sizeToConfirm: item.sizeToConfirm === true,
    quantity: item.quantity,
    selectedOptions: normalizeOptions(item.selectedOptions),
    stone: readStone(item.stone),
    engravingText: normalizeEngraving(item.engravingText),
  };
}

export function lineKey(
  item: Pick<CartItem, "variantId" | "selectedOptions" | "engravingText"> & {
    sizeToConfirm?: boolean;
    stone?: ChosenStone | null;
  }
): string {
  const options = normalizeOptions(item.selectedOptions)
    .map((option) => [option.kind, option.value] as const)
    .sort(([a], [b]) => a.localeCompare(b));
  const size = item.sizeToConfirm ? `${item.variantId}, size to confirm` : item.variantId;
  const stone = readStone(item.stone);
  const parts = [size, options, normalizeEngraving(item.engravingText)];
  return JSON.stringify(
    stone ? [...parts, [stone.type, stone.shape, stone.carat, stone.colour, stone.clarity]] : parts
  );
}

function isCartItem(value: unknown): value is CartItem {
  return normalizeCartItem(value as CartItemInput) !== null;
}

export function readCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isCartItem)
      .map((item) => normalizeCartItem(item))
      .filter((item): item is CartItem => item !== null);
  } catch {
    return [];
  }
}

export function writeCart(items: CartItem[]) {
  window.localStorage.setItem(CART_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event(CART_UPDATED_EVENT));
}

export function cartCount(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.quantity, 0);
}

export function addToCart(input: CartItemInput, maxStock: number): CartItem[] {
  const item = normalizeCartItem(input);
  if (!item) return readCart();
  const items = readCart();
  const key = lineKey(item);
  const existing = items.find((i) => lineKey(i) === key);
  const currentQty = existing ? existing.quantity : 0;
  const nextQty = Math.min(currentQty + item.quantity, maxStock);
  if (nextQty <= 0) return items;

  const next = existing
    ? items.map((i) => (lineKey(i) === key ? { ...i, quantity: nextQty } : i))
    : [...items, { ...item, quantity: nextQty }];
  writeCart(next);
  return next;
}

export function setCartItemQuantity(key: string, quantity: number, maxStock?: number): CartItem[] {
  const items = readCart();
  const capped = Math.max(0, Math.floor(quantity));
  const nextQty = typeof maxStock === "number" ? Math.min(capped, maxStock) : capped;
  let next: CartItem[];
  if (nextQty <= 0) {
    next = items.filter((i) => lineKey(i) !== key);
  } else {
    let found = false;
    next = items.map((i) => {
      if (lineKey(i) !== key) return i;
      found = true;
      return { ...i, quantity: nextQty };
    });
    if (!found) return items;
  }
  writeCart(next);
  return next;
}

export function removeCartItem(key: string): CartItem[] {
  const next = readCart().filter((i) => lineKey(i) !== key);
  writeCart(next);
  return next;
}

export function clearCart(): CartItem[] {
  writeCart([]);
  return [];
}
