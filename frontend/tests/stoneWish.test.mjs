import assert from "node:assert/strict";
import test from "node:test";
import { lowestStoneCents, stoneListHref } from "../src/lib/stones.ts";

const row = (type, carat, priceCents) => ({ type, carat, colour: "D-F", clarity: "VS", priceCents });

test("the carat picked with a setting narrows the stone list", () => {
  assert.equal(
    stoneListHref({ type: "LAB_DIAMOND", shape: "OVAL", carat: "2ct" }),
    "/build/stone?type=LAB_DIAMOND&shape=OVAL&from=2ct&to=2ct",
  );
  assert.equal(stoneListHref({ carat: "9ct" }), "/build/stone");
});

test("the price shown is the lowest for that stone and weight", () => {
  const prices = [row("LAB_DIAMOND", "1ct", 500), row("LAB_DIAMOND", "1ct", 300), row("MOISSANITE", "1ct", 100)];
  assert.equal(lowestStoneCents(prices, "LAB_DIAMOND", "1ct"), 300);
  assert.equal(lowestStoneCents(prices, "LAB_DIAMOND", "2ct"), null);
  assert.equal(lowestStoneCents(null, "LAB_DIAMOND", "1ct"), null);
});
