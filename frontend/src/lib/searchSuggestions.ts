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
};

export type Suggestions = { terms: SearchTerm[]; rings: SuggestedRing[]; total: number };

export function termHref(term: SearchTerm): string {
  return `/rings?${new URLSearchParams({ [term.kind]: term.value })}`;
}

export function searchHref(query: string): string {
  const search = query.trim();
  return search ? `/rings?${new URLSearchParams({ search })}` : "/rings";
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
