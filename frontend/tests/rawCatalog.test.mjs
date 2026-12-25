import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFileSync(join(root, relativePath), "utf8");

test("/rings facet loader covers the whole catalogue in parallel batches", () => {
  const page = read("src/pages/RingsPage.tsx");
  assert.match(page, /limit=24&page=1&sort=newest/);
  assert.match(page, /for \(let start = 2; start <= totalPages; start \+= 4\)/);
  assert.match(page, /Promise\.all\(\s*batch\.map/);
  // The old 10-page / 240-product cap would leave rings 241–358 out of facets.
  assert.doesNotMatch(page, /Math\.min\(json\.totalPages \|\| 1, 10\)/);
});

test("saved rings and saved builds explain hidden products instead of breaking", () => {
  const saved = read("src/pages/SavedRingsPage.tsx");
  assert.match(saved, /res\.status === 404/);
  assert.match(saved, /no longer in the/);
  assert.match(saved, /role="status"/);

  const build = read("src/lib/useBuildParts.ts");
  assert.match(build, /withdrawnSetting/);
  assert.match(build, /setWithdrawn\(true\)/);

  const buildPage = read("src/pages/BuildRingPage.tsx");
  assert.match(buildPage, /parts\.withdrawnSetting/);
  assert.match(buildPage, /no longer in the collection/);

  const stonePage = read("src/pages/BuildStonePage.tsx");
  assert.match(stonePage, /parts\.withdrawnSetting/);
});

test("unavailable cart lines do not link to hidden product slugs", () => {
  const cart = read("src/pages/CartPage.tsx");
  const drawer = read("src/components/CartDrawer.tsx");
  assert.match(cart, /\{q\?\.product && !issue \? \(/);
  assert.match(drawer, /\{q\?\.product && !issue \? \(/);
});
