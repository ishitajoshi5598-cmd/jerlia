import assert from "node:assert/strict";
import test from "node:test";
import { searchHref, splitMatch, termHref } from "../src/lib/searchSuggestions.ts";

test("suggestions link to the filtered ring list", () => {
  assert.equal(termHref({ kind: "stone", value: "DIAMOND" }), "/rings?stone=DIAMOND");
  assert.equal(searchHref(" rose & gold "), "/rings?search=rose+%26+gold");
  assert.equal(searchHref("  "), "/rings");
});

test("the typed letters stand out only at the start of a word", () => {
  assert.deepEqual(splitMatch("Diamond", "dia"), ["", "Dia", "mond"]);
  assert.deepEqual(splitMatch("White gold", "go"), ["White ", "go", "ld"]);
  assert.deepEqual(splitMatch("Band", "an"), ["Band", "", ""]);
  assert.deepEqual(splitMatch("Oval ring", ""), ["Oval ring", "", ""]);
});
