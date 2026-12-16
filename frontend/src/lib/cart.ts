export type CartItem = {
  variantId: number;
  quantity: number;
};

const CART_KEY = "jerlia_cart";
export const CART_UPDATED_EVENT = "jerlia:cart-updated";

function isCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.variantId === "number" &&
    Number.isInteger(v.variantId) &&
    v.variantId > 0 &&
    typeof v.quantity === "number" &&
    Number.isInteger(v.quantity) &&
    v.quantity > 0
  );
}

export function readCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isCartItem);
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

export function addToCart(variantId: number, quantity: number, maxStock: number): CartItem[] {
  const items = readCart();
  const existing = items.find((i) => i.variantId === variantId);
  const currentQty = existing ? existing.quantity : 0;
  const nextQty = Math.min(currentQty + quantity, maxStock);
  if (nextQty <= 0) return items;

  const next = existing
    ? items.map((i) => (i.variantId === variantId ? { ...i, quantity: nextQty } : i))
    : [...items, { variantId, quantity: nextQty }];
  writeCart(next);
  return next;
}

export function setCartItemQuantity(variantId: number, quantity: number, maxStock?: number): CartItem[] {
  const items = readCart();
  const capped = Math.max(0, Math.floor(quantity));
  const nextQty = typeof maxStock === "number" ? Math.min(capped, maxStock) : capped;
  let next: CartItem[];
  if (nextQty <= 0) {
    next = items.filter((i) => i.variantId !== variantId);
  } else if (items.some((i) => i.variantId === variantId)) {
    next = items.map((i) => (i.variantId === variantId ? { ...i, quantity: nextQty } : i));
  } else {
    next = [...items, { variantId, quantity: nextQty }];
  }
  writeCart(next);
  return next;
}

export function removeCartItem(variantId: number): CartItem[] {
  const next = readCart().filter((i) => i.variantId !== variantId);
  writeCart(next);
  return next;
}

export function clearCart(): CartItem[] {
  writeCart([]);
  return [];
}
