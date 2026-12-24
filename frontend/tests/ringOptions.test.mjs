import test from "node:test";
import assert from "node:assert/strict";
import { defaultSelections, fitPurity, metalChoices, puritiesForMetal, sortCarats } from "../src/lib/ringOptions.ts";

const option = (value, priceAdjustment = 0) => ({ value, label: value, priceAdjustment });
const values = (options) => options.map((o) => o.value);
const purities = [option("10K"), option("14K", 28000), option("18K", 58500), option("PT950")];
const groups = [
  { kind: "METAL_COLOUR", label: "Metal", options: ["YELLOW_GOLD", "ROSE_GOLD", "PLATINUM"].map((v) => option(v)) },
  { kind: "PURITY", label: "Purity", options: purities },
  { kind: "CARAT", label: "Carat", options: [option("1ct"), option("2ct", 51000)] },
];

test("carats run from small to large whatever order they were saved in", () => {
  const saved = ["1ct", "1.5ct", "2ct", "3ct", "4ct", "2.5ct", "3.5ct"].map((v) => option(v));
  assert.deepEqual(values(sortCarats(saved)), ["1ct", "1.5ct", "2ct", "2.5ct", "3ct", "3.5ct", "4ct"]);
});

test("a metal only offers purities that exist for it", () => {
  assert.deepEqual(values(puritiesForMetal("YELLOW_GOLD", purities)), ["10K", "14K", "18K"]);
  assert.deepEqual(values(puritiesForMetal("PLATINUM", purities)), ["PT950"]);
  // Never an empty list, even when the store has not set a fitting purity.
  assert.deepEqual(values(puritiesForMetal("PLATINUM", purities.slice(0, 2))), ["10K", "14K"]);
  assert.deepEqual(values(puritiesForMetal(null, purities)), values(purities));
});

test("changing the metal moves the purity and keeps a purity that still fits", () => {
  const gold = { METAL_COLOUR: "YELLOW_GOLD", PURITY: "18K", CARAT: "2ct" };
  assert.equal(fitPurity(groups, { ...gold, METAL_COLOUR: "ROSE_GOLD" }).PURITY, "18K");
  const platinum = fitPurity(groups, { ...gold, METAL_COLOUR: "PLATINUM" });
  assert.deepEqual(platinum, { METAL_COLOUR: "PLATINUM", PURITY: "PT950", CARAT: "2ct" });
  assert.equal(fitPurity(groups, { ...platinum, METAL_COLOUR: "YELLOW_GOLD" }).PURITY, "10K");
});

test("a ring opens in its own metal at its listed price, unless the link asks otherwise", () => {
  const ring = { metal: "ROSE_GOLD", optionGroups: groups };
  assert.deepEqual(defaultSelections(ring), { METAL_COLOUR: "ROSE_GOLD", PURITY: "10K", CARAT: "1ct" });
  assert.deepEqual(defaultSelections(ring, { metal: "PLATINUM", carat: "2ct" }), {
    METAL_COLOUR: "PLATINUM",
    PURITY: "PT950",
    CARAT: "2ct",
  });
  assert.equal(defaultSelections(ring, { metal: "SILVER" }).METAL_COLOUR, "ROSE_GOLD");
});

test("metal and purity become one list with only real combinations", () => {
  const metals = [option("YELLOW_GOLD"), option("PLATINUM")];
  assert.deepEqual(
    metalChoices(metals, purities).map((c) => c.metal.value + " " + c.purity.value),
    ["YELLOW_GOLD 10K", "YELLOW_GOLD 14K", "YELLOW_GOLD 18K", "PLATINUM PT950"],
  );
});
