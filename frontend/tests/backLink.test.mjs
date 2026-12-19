import test from "node:test";
import assert from "node:assert/strict";
import {
  fallbackBackPath,
  resolveBackDestination,
} from "../src/lib/backLink.ts";

test("direct arrivals fall back to sensible parent pages", () => {
  assert.equal(fallbackBackPath("/rings/demo-nia-asscher-31"), "/rings");
  assert.equal(fallbackBackPath("/rings/noor-emerald-solitaire/"), "/rings");
  assert.equal(fallbackBackPath("/shapes"), "/");
  assert.equal(fallbackBackPath("/cart"), "/rings");
  assert.equal(fallbackBackPath("/checkout"), "/rings");
  assert.equal(fallbackBackPath("/ring-size-guide"), "/");
  assert.equal(fallbackBackPath("/about"), "/");
  assert.equal(fallbackBackPath("/contact"), "/");
  assert.equal(fallbackBackPath("/shipping"), "/");
  assert.equal(fallbackBackPath("/returns"), "/");
  assert.equal(fallbackBackPath("/terms"), "/");
  assert.equal(fallbackBackPath("/privacy"), "/");
  assert.equal(fallbackBackPath("/order-confirmation/JRL-1001"), "/");
  assert.equal(fallbackBackPath("/rings"), "/");
  assert.equal(fallbackBackPath("/"), "/");
});

test("uses browser history when there is a previous in-site entry", () => {
  assert.deepEqual(resolveBackDestination("/rings/demo-nia-asscher-31", 2), {
    type: "history",
  });
  assert.deepEqual(resolveBackDestination("/shapes", 1), { type: "history" });
});

test("falls back to a link when this is the first history entry", () => {
  assert.deepEqual(resolveBackDestination("/rings/demo-nia-asscher-31", 0), {
    type: "link",
    to: "/rings",
  });
  assert.deepEqual(resolveBackDestination("/shapes", 0), { type: "link", to: "/" });
  assert.deepEqual(resolveBackDestination("/cart", 0), { type: "link", to: "/rings" });
  assert.deepEqual(resolveBackDestination("/checkout", null), {
    type: "link",
    to: "/rings",
  });
  assert.deepEqual(resolveBackDestination("/contact", undefined), {
    type: "link",
    to: "/",
  });
});
