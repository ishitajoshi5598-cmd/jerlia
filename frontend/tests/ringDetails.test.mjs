import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CATEGORY_RULES } from "../src/lib/categories.ts";
import { pictureFitsStyle } from "../src/lib/stonePictures.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("the plain computer-made ring only stands in for solitaires", () => {
  for (const style of CATEGORY_RULES.rings.allowedStyles) {
    assert.equal(pictureFitsStyle(style), style === "SOLITAIRE", style);
  }
});

test("the ring page shows a detail only when it is known", () => {
  const page = read("src/pages/RingDetailPage.tsx");
  for (const field of ["sideStones", "bandWidthMm", "settingHeightMm", "weightGrams"]) {
    assert.match(page, new RegExp(`product\\.${field}\\s*\\?`), field);
  }
});

test("every ring style has a name and its own icon", () => {
  const names = read("src/lib/catalog.ts");
  const icons = read("src/components/StyleIcon.tsx");
  for (const style of CATEGORY_RULES.rings.allowedStyles) {
    assert.ok(names.includes(`value: "${style}"`), style);
    assert.ok(icons.includes(`style === "${style}"`), style);
  }
});
