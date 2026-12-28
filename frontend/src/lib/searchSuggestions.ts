import { CATEGORY_RULES, CATEGORY_SLUGS, productPath, type CategorySlug } from "./categories.ts";

export type SearchTerm = {
  kind: "stone" | "shape" | "style" | "metal";
  value: string;
  label: string;
  count: number;
};

export type SuggestedRing = {
  id: number;
  name: string;
  slug: string;
  basePrice: number;
  isSetting?: boolean;
  shape: string | null;
  imageUrl: string | null;
  categorySlug?: string | null;
  sizeType?: string | null;
};

export type Suggestions = { terms: SearchTerm[]; rings: SuggestedRing[]; total: number };

export function termHref(term: Pick<SearchTerm, "kind" | "value">): string {
  if (term.kind === "style") {
    if ((CATEGORY_RULES.necklaces.allowedStyles as readonly string[]).includes(term.value)) {
      return `/necklaces?${new URLSearchParams({ style: term.value })}`;
    }
    if ((CATEGORY_RULES.earrings.allowedStyles as readonly string[]).includes(term.value)) {
      return `/earrings?${new URLSearchParams({ style: term.value })}`;
    }
  }
  return `/rings?${new URLSearchParams({ [term.kind]: term.value })}`;
}

export type CategorySuggestion = { slug: CategorySlug; name: string; path: string };

/** Categories whose name matches what the visitor typed. */
export function categorySuggestions(query: string): CategorySuggestion[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return CATEGORY_SLUGS.filter((slug) => {
    const name = CATEGORY_RULES[slug].name.toLowerCase();
    return name.split(/\s+/).some((word) => word.startsWith(q)) || name.startsWith(q);
  }).map((slug) => ({
    slug,
    name: CATEGORY_RULES[slug].name,
    path: CATEGORY_RULES[slug].path,
  }));
}

/** All results for a search. "necklace" opens the necklaces, not a ring search. */
export function searchHref(query: string): string {
  const search = query.trim();
  const category =
    search.length > 2 ? categorySuggestions(search).find(({ slug }) => slug !== "rings") : undefined;
  if (category && !/^rings?$/i.test(search)) return category.path;
  return search ? `/rings?${new URLSearchParams({ search })}` : "/rings";
}

/** Every product suggestion opens on its own category path. */
export function suggestionHref(item: Pick<SuggestedRing, "slug" | "categorySlug">): string {
  return productPath(item.categorySlug ?? "rings", item.slug);
}

/** Splits text so the part the customer typed can stand out. */
export function splitMatch(text: string, query: string): [string, string, string] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const lower = text.toLowerCase();
  for (const word of words) {
    for (let at = lower.indexOf(word); at >= 0; at = lower.indexOf(word, at + 1)) {
      if (at === 0 || !/[\p{L}\p{N}]/u.test(lower[at - 1])) {
        return [text.slice(0, at), text.slice(at, at + word.length), text.slice(at + word.length)];
      }
    }
  }
  return [text, "", ""];
}
