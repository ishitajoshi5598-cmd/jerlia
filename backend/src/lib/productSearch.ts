import type { Metal, Shape, Stone, Style } from "@prisma/client";
import { prisma } from "./prisma";

export type SearchTermKind = "stone" | "shape" | "style" | "metal";
export type SearchTerm = { kind: SearchTermKind; value: string; label: string; count: number };

export type SearchableRing = {
  id: number;
  name: string;
  description: string;
  metal: Metal;
  stone: Stone;
  shape: Shape | null;
  style: Style;
  category?: { name: string; slug: string } | null;
  optionGroups: { options: { value: string }[] }[];
};

/** "WHITE_GOLD" -> "White gold". */
function labelOf(value: string): string {
  const words = value.toLowerCase().replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function wordsOf(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}.]+/gu) ?? [];
}

/** Every typed word must begin a word of the text: "dia" finds "Diamond". */
function matches(typed: string[], text: string[]): boolean {
  return typed.every((word) => text.some((candidate) => candidate.startsWith(word)));
}

function metalsOf(ring: SearchableRing): string[] {
  const offered = ring.optionGroups.flatMap((group) => group.options.map((o) => o.value));
  return [...new Set([ring.metal, ...offered])];
}

function traitsOf(ring: SearchableRing): { kind: SearchTermKind; value: string }[] {
  return [
    ...(ring.stone === "NONE" ? [] : [{ kind: "stone" as const, value: ring.stone }]),
    ...(ring.shape ? [{ kind: "shape" as const, value: ring.shape }] : []),
    { kind: "style" as const, value: ring.style },
    ...metalsOf(ring).map((value) => ({ kind: "metal" as const, value })),
  ];
}

/** Rings matching the words typed, with matches in the name first. */
export function matchRings<T extends SearchableRing>(rings: T[], search: string): T[] {
  const typed = wordsOf(search);
  if (typed.length > 0) {
    const named: T[] = [];
    const described: T[] = [];
    for (const ring of rings) {
      const categoryWords = ring.category
        ? [...wordsOf(ring.category.name), ...wordsOf(ring.category.slug.replace(/-/g, " "))]
        : ["ring", "rings"];
      const name = [...wordsOf(ring.name), ...categoryWords];
      if (matches(typed, name)) named.push(ring);
      else if (
        matches(typed, [...name, ...traitsOf(ring).flatMap((t) => wordsOf(labelOf(t.value)))])
      )
        described.push(ring);
    }
    if (named.length + described.length > 0) return [...named, ...described];
  }
  // Nothing begins with those words, so look for the text anywhere.
  const text = search.trim().toLowerCase();
  return rings.filter((ring) => `${ring.name}\n${ring.description}`.toLowerCase().includes(text));
}

/** Stones, shapes, styles and metals that rings on sale really have. */
export function matchTerms(rings: SearchableRing[], search: string, limit = 5): SearchTerm[] {
  const typed = wordsOf(search).filter(
    (word) => !/^(rings?|necklaces?|earrings?)$/.test(word)
  );
  if (typed.length === 0) return [];
  const found = new Map<string, SearchTerm>();
  for (const ring of rings) {
    for (const { kind, value } of traitsOf(ring)) {
      const key = `${kind}:${value}`;
      const known = found.get(key);
      if (known) known.count += 1;
      else if (matches(typed, wordsOf(labelOf(value)))) {
        found.set(key, { kind, value, label: labelOf(value), count: 1 });
      }
    }
  }
  const starts = (term: SearchTerm) => (term.label.toLowerCase().startsWith(typed[0]) ? 0 : 1);
  return [...found.values()]
    .sort((a, b) => starts(a) - starts(b) || b.count - a.count)
    .slice(0, limit);
}

/** Active rings with only the fields a search reads, newest first. */
export function loadSearchableRings(): Promise<SearchableRing[]> {
  return prisma.product.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      description: true,
      metal: true,
      stone: true,
      shape: true,
      style: true,
      category: { select: { name: true, slug: true } },
      optionGroups: {
        where: { kind: "METAL_COLOUR" },
        select: { options: { where: { enabled: true }, select: { value: true } } },
      },
    },
  });
}
