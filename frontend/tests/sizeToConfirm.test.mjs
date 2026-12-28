import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lineKey, normalizeCartItem } from "../src/lib/cart.ts";
import { isSizeToConfirm } from "../src/lib/ringSize.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const item = (extra) => normalizeCartItem({ variantId: 7, quantity: 1, ...extra });

test("a ring without a size stays apart from the same ring in a chosen size", () => {
  assert.equal(item({}).sizeToConfirm, false);
  assert.equal(item({ sizeToConfirm: true }).sizeToConfirm, true);
  assert.notEqual(lineKey(item({})), lineKey(item({ sizeToConfirm: true })));
  // Bags saved before this change keep the same line.
  assert.equal(lineKey({ variantId: 7 }), JSON.stringify([7, [], null]));
});

test("the shop and the server use the same words for an unknown size", () => {
  const words = read("../backend/src/lib/sizeToConfirm.ts").match(/SIZE_TO_CONFIRM = "(.+)"/)[1];
  assert.equal(isSizeToConfirm(words), true);
  assert.equal(isSizeToConfirm("7"), false);
});

test("both buy buttons work without a size, and checkout says so to the server", () => {
  const page = read("src/pages/RingDetailPage.tsx");
  assert.match(page, /const sizeToConfirm = productRules\.canConfirmSizeLater && !selectedVariant;/);
  assert.doesNotMatch(page, /askForSize|Choose size/);
  assert.match(read("src/pages/CheckoutPage.tsx"), /sizeToConfirm: c\.sizeToConfirm/);
});
