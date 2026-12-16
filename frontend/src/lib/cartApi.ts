import type { CartItem } from "./cart";

export type CartQuoteItem = {
  variantId: number;
  ringSize: string;
  stock: number;
  available: boolean;
  reason: "unavailable" | "out_of_stock" | null;
  product: { id: number; name: string; slug: string };
  image: { url: string; altText: string } | null;
  unitPriceCents: number;
  currency: "USD";
};

export type CartLine = {
  variantId: number;
  quantity: number;
  quote: CartQuoteItem | null;
};

export async function fetchCartQuote(variantIds: number[]): Promise<CartQuoteItem[]> {
  if (variantIds.length === 0) return [];
  const apiBase = import.meta.env.VITE_API_URL || "http://localhost:4000";
  const url = `${apiBase}/api/cart/quote?ids=${encodeURIComponent(variantIds.join(","))}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error("Unable to load cart details.");
  }
  const data = (await res.json()) as { items: CartQuoteItem[] };
  return data.items;
}

export function mergeCartWithQuote(cart: CartItem[], quotes: CartQuoteItem[]): CartLine[] {
  const byId = new Map(quotes.map((q) => [q.variantId, q]));
  return cart.map((item) => ({
    variantId: item.variantId,
    quantity: item.quantity,
    quote: byId.get(item.variantId) ?? null,
  }));
}

export function lineIssue(line: CartLine): string | null {
  if (!line.quote) return "This item is no longer available.";
  if (!line.quote.available) {
    return line.quote.reason === "out_of_stock" ? "This size is out of stock." : "This item is unavailable.";
  }
  if (line.quantity > line.quote.stock) {
    return `Only ${line.quote.stock} left in stock. Reduce quantity to continue.`;
  }
  return null;
}

export function isPurchasable(line: CartLine): boolean {
  return lineIssue(line) === null;
}

export function cartSubtotalCents(lines: CartLine[]): number {
  return lines.reduce((sum, line) => {
    if (!line.quote || !line.quote.available) return sum;
    return sum + line.quote.unitPriceCents * line.quantity;
  }, 0);
}
