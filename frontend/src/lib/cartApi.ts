import { lineKey, type CartItem, type SelectedOption } from "./cart";
import type { ChosenStone } from "./stones";
import { API_BASE } from "./apiBase";

export type QuoteOptionSnapshot = {
  kind: string;
  groupLabel: string | null;
  value: string;
  label: string;
  priceAdjustmentCents: number;
};

export type CartQuoteReason = "unavailable" | "out_of_stock" | "invalid_options" | "invalid_engraving";

export type CartQuoteItem = {
  variantId: number;
  ringSize: string;
  sizeType: "RING" | "CHAIN_LENGTH" | "NONE";
  sizeLabel: string | null;
  categorySlug: string;
  stock: number;
  available: boolean;
  reason: CartQuoteReason | null;
  reasonMessage?: string;
  product: { id: number; name: string; slug: string } | null;
  image: { url: string; altText: string } | null;
  selectedOptions: QuoteOptionSnapshot[];
  engravingText: string | null;
  optionAdjustmentCents: number;
  engravingPriceCents: number;
  unitPriceCents: number;
  currency: "USD";
};

export type CartLine = {
  key: string;
  item: CartItem;
  variantId: number;
  quantity: number;
  quote: CartQuoteItem | null;
};

export type QuoteRequestItem = {
  variantId: number;
  sizeToConfirm: boolean;
  selectedOptions: SelectedOption[];
  stone?: ChosenStone | null;
  engravingText: string | null;
};

export async function fetchCartQuote(items: QuoteRequestItem[] | CartItem[]): Promise<CartQuoteItem[]> {
  if (items.length === 0) return [];
  const res = await fetch(`${API_BASE}/api/cart/quote`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: items.map((item) => ({
        variantId: item.variantId,
        sizeToConfirm: item.sizeToConfirm,
        selectedOptions: item.selectedOptions ?? [],
        stone: item.stone ?? undefined,
        engravingText: item.engravingText ?? null,
      })),
    }),
  });
  if (!res.ok) {
    throw new Error("Unable to load cart details.");
  }
  const data = (await res.json()) as { items: CartQuoteItem[] };
  return data.items;
}

export function mergeCartWithQuote(cart: CartItem[], quotes: CartQuoteItem[]): CartLine[] {
  return cart.map((item, index) => ({
    key: lineKey(item),
    item,
    variantId: item.variantId,
    quantity: item.quantity,
    quote: quotes[index] ?? null,
  }));
}

export function lineIssue(line: CartLine): string | null {
  if (!line.quote) return "This item is no longer available.";
  if (!line.quote.available) {
    if (line.quote.reason === "out_of_stock") {
      if (line.quote.sizeType === "CHAIN_LENGTH") return "This chain length is out of stock.";
      if (line.quote.sizeType === "NONE") return "This piece is out of stock.";
      return line.item.sizeToConfirm ? "This ring is out of stock." : "This size is out of stock.";
    }
    if (line.quote.reason === "invalid_options") {
      return (
        line.quote.reasonMessage ||
        "Selected options are no longer available. Please remove this item and add it again."
      );
    }
    if (line.quote.reason === "invalid_engraving") {
      return line.quote.reasonMessage || "Engraving text is invalid. Please remove this item and add it again.";
    }
    return "This item is unavailable.";
  }
  if (!line.quote.product) return "This item is unavailable.";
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
    if (!line.quote || !line.quote.available || !line.quote.product) return sum;
    return sum + line.quote.unitPriceCents * line.quantity;
  }, 0);
}
