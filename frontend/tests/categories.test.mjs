import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CATEGORY_FILTERS,
  CATEGORY_RULES,
  CATEGORY_SLUGS,
  describeSize,
  productPath,
} from "../src/lib/categories.ts";
import { searchHref, termHref } from "../src/lib/searchSuggestions.ts";

test("every product opens under its own category", () => {
  assert.equal(productPath({ slug: "a", category: { slug: "rings" } }), "/rings/a");
  assert.equal(productPath("wedding-rings", "b"), "/wedding-rings/b");
  assert.equal(productPath({ slug: "c", category: { slug: "necklaces" } }), "/necklaces/c");
  assert.equal(productPath("earrings", "d"), "/earrings/d");
  // Bags and links saved before categories existed are all rings.
  assert.equal(productPath(undefined, "old"), "/rings/old");
});

test("sizes read correctly for each category", () => {
  assert.equal(describeSize("RING", "7"), "Ring size 7");
  assert.equal(describeSize("CHAIN_LENGTH", "18"), "Chain length 18 in");
  assert.equal(describeSize("NONE", "ONE_SIZE"), null);
});

test("filters fit the category", () => {
  for (const slug of CATEGORY_SLUGS.filter((s) => s !== "rings")) {
    assert.ok(!CATEGORY_FILTERS[slug].includes("shape"));
    assert.ok(!CATEGORY_FILTERS[slug].includes("carat"));
  }
  assert.ok(CATEGORY_FILTERS.necklaces.includes("length"));
  assert.ok(!CATEGORY_FILTERS.earrings.includes("size"));
  assert.ok(CATEGORY_FILTERS["wedding-rings"].includes("size"));
});

test("searching for a category opens it", () => {
  assert.equal(searchHref("necklace"), "/necklaces");
  assert.equal(searchHref("Wedding"), "/wedding-rings");
  assert.equal(searchHref("ring"), "/rings?search=ring");
  assert.equal(searchHref("oval"), "/rings?search=oval");
  assert.equal(termHref({ kind: "style", value: "PENDANT" }), "/necklaces?style=PENDANT");
});

test("an empty category has a friendly page and stays out of search engines", () => {
  const page = readFileSync(new URL("../src/pages/RingsPage.tsx", import.meta.url), "utf8");
  assert.match(page, /title=\{rules\.emptyMessage\}/);
  assert.match(page, /noindex/);
  for (const slug of CATEGORY_SLUGS) assert.match(CATEGORY_RULES[slug].emptyMessage, /on their way/);
});
