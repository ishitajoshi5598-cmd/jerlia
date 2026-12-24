import test from "node:test";
import assert from "node:assert/strict";
import {
  adviseSize,
  circumferenceForSize,
  formatUsSize,
  sizeForCircumference,
  sizeForDiameter,
  diameterForSize,
} from "../src/lib/ringSize.ts";
import { formatStoneSize, parseCarat, stonePaths, stoneSizeMm } from "../src/lib/stoneGeometry.ts";
import {
  arrivesBy,
  deliveryWindow,
  parseDateInput,
  parseTransit,
} from "../src/lib/deliveryEstimate.ts";
import { plainCase } from "../src/lib/plainCase.ts";
import { daysUntil, dueLabel } from "../src/lib/workshopDates.ts";

test("US ring sizes match the published millimetres", () => {
  const published = { 5: 49.3, 6: 51.9, 7: 54.4, 8: 57.0, 9: 59.5 };
  for (const [size, mm] of Object.entries(published)) {
    assert.equal(Number(circumferenceForSize(Number(size)).toFixed(1)), mm);
    assert.ok(Math.abs(sizeForCircumference(mm) - Number(size)) < 0.05);
  }
  assert.ok(Math.abs(sizeForDiameter(diameterForSize(6.5)) - 6.5) < 1e-9);
  assert.equal(formatUsSize(6.5), "6½");
  assert.equal(formatUsSize(6.98), "7");
});

test("size advice rounds up between sizes and never sells a size we do not make", () => {
  const offered = ["5", "6", "7", "8", "9"];
  assert.deepEqual(adviseSize(7.1, offered), {
    size: "7",
    between: false,
    tooSmall: false,
    tooLarge: false,
  });
  assert.equal(adviseSize(6.5, offered).size, "7");
  assert.equal(adviseSize(6.5, offered).between, true);
  assert.equal(adviseSize(4.75, offered).size, "5");
  assert.equal(adviseSize(4.5, offered).size, null);
  assert.equal(adviseSize(4.5, offered).tooSmall, true);
  assert.equal(adviseSize(9.5, offered).tooLarge, true);
  assert.equal(adviseSize(NaN, offered).size, null);
});

test("stone sizes are close to trade charts and unknown stones give no figure", () => {
  const near = (value, target) =>
    assert.ok(Math.abs(value - target) <= 0.35, `${value} vs ${target}`);
  near(stoneSizeMm("ROUND", 1).width, 6.4);
  near(stoneSizeMm("ROUND", 2).width, 8.1);
  near(stoneSizeMm("PRINCESS", 1).width, 5.5);
  near(stoneSizeMm("OVAL", 1).length, 8);
  // Sapphire is denser than diamond, so the same weight is smaller.
  assert.ok(stoneSizeMm("OVAL", 1, "SAPPHIRE").width < stoneSizeMm("OVAL", 1).width);
  assert.equal(stoneSizeMm("TOI_ET_MOI", 1), null);
  assert.equal(stoneSizeMm("ROUND", 1, "NONE"), null);
  assert.equal(stoneSizeMm(null, 1), null);
  assert.equal(parseCarat("1.5ct"), 1.5);
  assert.equal(parseCarat("none"), null);
  assert.equal(formatStoneSize({ width: 6.42, length: 6.42 }), "6.4 mm");
  for (const shape of ["ROUND", "PEAR", "EMERALD", "MARQUISE", "ELONGATED_HEXAGON"]) {
    const paths = stonePaths(shape, stoneSizeMm(shape, 1));
    assert.doesNotMatch(paths.outline + paths.facets, /NaN|undefined/);
  }
});

test("delivery estimates come only from numbers the owner wrote", () => {
  assert.deepEqual(parseTransit("7–10 business days"), { min: 7, max: 10, business: true });
  assert.deepEqual(parseTransit("2-3 weeks"), { min: 14, max: 21, business: false });
  assert.equal(parseTransit("soon"), null);
  assert.equal(deliveryWindow(5, "soon"), null);

  // Thursday 24 December 2026, 3 days to make, 7 to 10 business days to arrive.
  const window = deliveryWindow(3, "7–10 business days", new Date(2026, 11, 24, 15));
  assert.deepEqual(window, { earliest: new Date(2027, 0, 7), latest: new Date(2027, 0, 12) });
  assert.equal(arrivesBy(new Date(2027, 0, 12), window), "yes");
  assert.equal(arrivesBy(new Date(2027, 0, 11), window), "close");
  assert.equal(arrivesBy(new Date(2027, 0, 6), window), "no");
  assert.equal(parseDateInput("2027-02-31"), null);
});

test("text typed in capitals is set in sentence case and names keep theirs", () => {
  assert.equal(plainCase("WITHIN 24 HOURS"), "Within 24 hours");
  assert.equal(plainCase("SENT TO THE USA"), "Sent to the USA");
  assert.equal(plainCase("The Jerlia promise"), "The Jerlia promise");
});

test("workshop due dates count calendar days", () => {
  const now = new Date(2026, 11, 24, 23, 50);
  assert.equal(daysUntil(new Date(2026, 11, 25, 0, 5).toISOString(), now), 1);
  assert.equal(dueLabel(1), "Due tomorrow");
  assert.equal(dueLabel(0), "Due today");
  assert.equal(dueLabel(-1), "1 day late");
  assert.equal(dueLabel(-3), "3 days late");
});

test("the job card never shows who the ring is for or what it cost", async () => {
  const { readFileSync } = await import("node:fs");
  const page = readFileSync(
    new URL("../src/pages/admin/AdminJobCardPage.tsx", import.meta.url),
    "utf8",
  );
  assert.doesNotMatch(page, /customerName|\.email|\.phone|address|Cents|formatPrice/);
});
