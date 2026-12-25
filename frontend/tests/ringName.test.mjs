import assert from "node:assert/strict";
import test from "node:test";
import { splitRingName } from "../src/lib/ringName.ts";
import { formatPriceShort } from "../src/lib/format.ts";

test("a ring's own name is split from the words that describe it", () => {
  assert.deepEqual(
    splitRingName("DEMO – Camille Oval Solitaire Lab-Grown Diamond Engagement Ring"),
    { title: "Camille", detail: "Oval solitaire lab-grown diamond engagement ring (demo)" },
  );
  assert.deepEqual(splitRingName("Champagne Celine Oval Ring"), {
    title: "Champagne Celine",
    detail: "Oval ring",
  });
  assert.deepEqual(splitRingName("Serene Sapphire Solitaire Ring"), {
    title: "Serene",
    detail: "Sapphire solitaire ring",
  });
});

test("a name that does not split stays whole", () => {
  assert.deepEqual(splitRingName("Oval Solitaire Ring"), {
    title: "Oval Solitaire Ring",
    detail: null,
  });
  assert.deepEqual(splitRingName("TEST Ring - Do Not Sell"), {
    title: "TEST Ring - Do Not Sell",
    detail: null,
  });
});

test("short prices drop empty cents and never real ones", () => {
  assert.equal(formatPriceShort(135500), "$1,355");
  assert.equal(formatPriceShort(135550), "$1,355.50");
});
