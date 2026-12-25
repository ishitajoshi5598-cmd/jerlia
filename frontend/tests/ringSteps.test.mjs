import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stoneChoices } from "../src/lib/ringSteps.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const rings = [
  { stone: "DIAMOND", shape: "OVAL", style: "SOLITAIRE" },
  { stone: "DIAMOND", shape: "PEAR", style: "SOLITAIRE" },
  { stone: "RUBY", shape: null, style: "HALO" },
];

test("the stone question offers only stones the shop has, with real counts", () => {
  assert.deepEqual(
    stoneChoices(rings).map((choice) => [choice.value, choice.count]),
    [
      ["DIAMOND", 2],
      ["RUBY", 1],
    ],
  );
  assert.equal(stoneChoices(rings, { shape: "OVAL" }).length, 1);
  assert.deepEqual(stoneChoices(rings, { style: "BAND" }), []);
});

test("the question opens by itself once, and never over a search or a chosen stone", () => {
  const page = read("src/pages/RingsPage.tsx");
  assert.match(page, /stone \|\| search \|\| stonesOnOffer\.length < 2 \|\| wasStoneAsked\(\)/);
  assert.match(page, /rememberStoneAsked\(\)/);
});

test("both pages show the three steps, and the ring page can still be bought from directly", () => {
  assert.match(read("src/pages/RingsPage.tsx"), /<RingSteps\s+current=\{0\}/);
  const ring = read("src/pages/RingDetailPage.tsx");
  assert.match(ring, /current=\{stoneReady \? 2 : 1\}/);
  assert.doesNotMatch(ring, /disabled=\{[^}]*stoneReady/);
});
