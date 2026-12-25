import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSavedRings, toggleSlug } from "../src/lib/savedRings.ts";

test("saved rings ignore broken or unexpected storage", () => {
  assert.deepEqual(parseSavedRings(null), []);
  assert.deepEqual(parseSavedRings("{oops"), []);
  assert.deepEqual(parseSavedRings('{"a":1}'), []);
  assert.deepEqual(parseSavedRings('["a-ring", 4, "../admin", "a-ring"]'), ["a-ring"]);
});

test("the heart adds a ring first in the list, removes it again, and stops at 50", () => {
  assert.deepEqual(toggleSlug(["a"], "b"), ["b", "a"]);
  assert.deepEqual(toggleSlug(["b", "a"], "b"), ["a"]);
  const many = Array.from({ length: 50 }, (_, index) => `ring-${index}`);
  assert.equal(toggleSlug(many, "new").length, 50);
});
