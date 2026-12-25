import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { lineKey, normalizeCartItem } from "../src/lib/cart.ts";
import { parseBuild, settingPriceCents, stoneFits } from "../src/lib/ringBuild.ts";
import { pricesFromForm, pricesToForm } from "../src/lib/stonePriceForm.ts";
import { filterStones, readStoneFilter } from "../src/lib/stoneList.ts";
import { ringPicture, stonePicture } from "../src/lib/stonePictures.ts";
import {
  STONE_SHAPES,
  closestStone,
  priceOfStone,
  readStone,
  stoneGradeText,
  stoneName,
} from "../src/lib/stones.ts";

const LAB = { type: "LAB_DIAMOND", carat: "1ct", colour: "G-H", clarity: "VS" };
const MOISSANITE = { type: "MOISSANITE", carat: "2ct", colour: "", clarity: "" };
const PRICES = [
  { ...LAB, priceCents: 45000 },
  { ...LAB, carat: "2ct", clarity: "SI", priceCents: 90000 },
  { ...MOISSANITE, priceCents: 30000 },
];

test("a stone is read only when every part is known", () => {
  const oval = { ...LAB, shape: "OVAL" };
  assert.deepEqual(readStone({ ...oval, priceCents: 1 }), oval);
  assert.equal(readStone({ ...oval, colour: "Z" }), null);
  assert.equal(readStone({ ...oval, shape: "TOI_ET_MOI" }), null);
  assert.equal(readStone({ ...oval, type: "RUBY" }), null);
  // Moissanite is not graded like a diamond.
  assert.deepEqual(readStone({ ...MOISSANITE, shape: "PEAR", colour: "G-H" }), {
    ...MOISSANITE,
    shape: "PEAR",
  });
});

test("stones are named in full, and moissanite is never called a diamond", () => {
  assert.equal(stoneName({ ...LAB, shape: "OVAL" }), "1ct oval lab diamond");
  assert.equal(stoneName({ ...MOISSANITE, shape: "PEAR" }), "2ct size pear moissanite");
  assert.equal(stoneGradeText(LAB), "G-H colour, VS clarity");
  assert.equal(stoneGradeText(MOISSANITE), "");
});

test("an unsold stone has no price and moves to the closest one on sale", () => {
  assert.equal(priceOfStone(PRICES, LAB), 45000);
  assert.equal(priceOfStone(PRICES, { ...LAB, carat: "2ct" }), null);
  assert.equal(closestStone(PRICES, { ...LAB, carat: "2ct" }).clarity, "SI");
  assert.equal(closestStone(PRICES, { ...LAB, carat: "2ct" }, ["1ct"]).carat, "1ct");
  assert.equal(closestStone(PRICES, { ...LAB, type: "NATURAL_DIAMOND" }), null);
});

test("a setting takes only its own shapes and weights, at its own price", () => {
  const ring = {
    basePrice: 100000,
    shape: "ROUND",
    settingShapes: ["ROUND", "OVAL"],
    optionGroups: [
      { kind: "PURITY", options: [{ value: "18K", priceAdjustment: 12000 }] },
      { kind: "CARAT", options: [{ value: "1ct", priceAdjustment: 99999 }] },
    ],
  };
  assert.equal(stoneFits(ring, { ...LAB, shape: "OVAL" }), true);
  assert.equal(stoneFits(ring, { ...LAB, shape: "PEAR" }), false);
  assert.equal(stoneFits(ring, { ...LAB, shape: "OVAL", carat: "2ct" }), false);
  assert.equal(settingPriceCents(ring, { metal: null, purity: "18K" }), 112000);
});

test("a broken saved ring is ignored", () => {
  assert.deepEqual(parseBuild("not json"), { setting: null, stone: null, engraving: "" });
  assert.deepEqual(parseBuild('{"setting":{"slug":"../x"},"stone":{"type":"x"}}'), {
    setting: null,
    stone: null,
    engraving: "",
  });
});

test("different stones are different bag lines, and old bag lines keep their key", () => {
  const line = { variantId: 3, quantity: 1, selectedOptions: [], engravingText: null };
  assert.equal(lineKey(line), "[3,[],null]");
  const oval = { ...line, stone: { ...LAB, shape: "OVAL" } };
  assert.notEqual(lineKey(oval), lineKey(line));
  assert.notEqual(lineKey(oval), lineKey({ ...line, stone: { ...LAB, shape: "PEAR" } }));
  assert.deepEqual(normalizeCartItem(oval).stone, oval.stone);
  assert.equal(normalizeCartItem(line).stone, null);
});

test("the admin price list reads dollars and stops at a wrong one", () => {
  const form = pricesToForm(PRICES);
  assert.deepEqual(pricesFromForm(form), { ok: true, prices: PRICES });
  const key = "LAB_DIAMOND|3ct|G-H|VS";
  assert.equal(pricesFromForm({ ...form, [key]: " " }).prices.length, 3);
  assert.equal(pricesFromForm({ [key]: "$1,250.5" }).prices[0].priceCents, 125050);
  for (const typed of ["0", "-5", "abc", "1.234"]) {
    assert.deepEqual(pricesFromForm({ [key]: typed }), { ok: false, key, type: "LAB_DIAMOND" });
  }
});

test("the stone list filters by grade, weight and budget, and ignores unknown filters", () => {
  const start = { type: "LAB_DIAMOND", shape: "OVAL" };
  const read = (query) => readStoneFilter(new URLSearchParams(query), start);
  assert.deepEqual(
    filterStones(PRICES, read("")).map((row) => row.priceCents),
    [45000, 90000],
  );
  assert.equal(filterStones(PRICES, read("sort=price-desc"))[0].priceCents, 90000);
  assert.equal(filterStones(PRICES, read("clarity=SI")).length, 1);
  assert.equal(filterStones(PRICES, read("from=1.5ct"))[0].carat, "2ct");
  assert.equal(filterStones(PRICES, read("max=450")).length, 1);
  assert.equal(filterStones(PRICES, read("max=449")).length, 0);
  assert.equal(filterStones(PRICES, read(""), ["1ct"]).length, 1);
  // Moissanite has no colour or clarity grades to filter by.
  assert.equal(filterStones(PRICES, read("type=MOISSANITE&clarity=VS")).length, 1);
  const odd = read("type=RUBY&shape=STAR&colour=Z&from=9ct&min=-3&sort=x");
  assert.equal(odd.type, "LAB_DIAMOND");
  assert.equal(odd.shape, "OVAL");
  assert.deepEqual(
    [odd.colours, odd.caratMin, odd.budgetMin, odd.sort],
    [[], null, null, "price-asc"],
  );
});

test("every cut has its stone picture and its ring in every metal and pictured size", () => {
  for (const shape of STONE_SHAPES) {
    assert.ok(existsSync(`public${stonePicture(shape)}`), shape);
    for (const metal of ["YELLOW_GOLD", "ROSE_GOLD", "WHITE_GOLD", "PLATINUM"]) {
      for (const carat of [1, 1.5, 2, 2.5, 3, 3.5, 4]) {
        const { url } = ringPicture(shape, metal, carat);
        assert.ok(existsSync(`public${url}`), url);
      }
    }
  }
  assert.equal(ringPicture("OVAL", null, 3).carat, 3);
});
