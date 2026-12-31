import { API_BASE } from "./apiBase";
import type { Product } from "./types";

/** "Hilary – 1.11ct" belongs to the design "Hilary". A leading "DEMO – " is ignored. */
export const designName = (name: string) => name.replace(/^DEMO\s*[–-]\s*/i, "").split(/\s+[–-]\s+/)[0].trim();

/** Every ready-to-ship piece in a category, read page by page. */
export async function fetchReadyPieces(category: string, filters: Record<string, string> = {}): Promise<Product[]> {
  const all: Product[] = [];
  for (let page = 1; ; page += 1) {
    const query = new URLSearchParams({ ...filters, category, madeToOrder: "false", sort: "newest", limit: "24", page: String(page) });
    const res = await fetch(`${API_BASE}/api/products?${query}`);
    if (!res.ok) throw new Error("load failed");
    const json = (await res.json()) as { items: Product[]; total: number };
    all.push(...json.items);
    if (json.items.length === 0 || all.length >= json.total) return all;
  }
}

/** One entry per carat a ready product offers, smallest first; a product without carats counts once. */
export function readyOptions(item: Product) {
  const carats = item.optionGroups?.find((group) => group.kind === "CARAT")?.options ?? [];
  if (carats.length === 0) return [{ item, carat: undefined as string | undefined, price: item.basePrice }];
  return [...carats]
    .sort((a, b) => parseFloat(a.value) - parseFloat(b.value))
    .map((option) => ({ item, carat: option.value as string | undefined, price: item.basePrice + option.priceAdjustment }));
}
