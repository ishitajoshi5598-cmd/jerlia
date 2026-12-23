import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFileSync(join(root, relativePath), "utf8");

test("products list keeps filters in the URL, stores columns and uses the bulk endpoint", () => {
  const page = read("src/pages/admin/AdminProductsPage.tsx");
  assert.match(page, /useSearchParams/);
  assert.match(page, /setSearchParams\(next, \{ replace: true \}\)/);
  assert.match(page, /jerlia-admin-products-columns/);
  assert.match(page, /localStorage\.setItem\(COLUMNS_KEY/);
  assert.match(page, /\/api\/admin\/products\/bulk/);
  assert.match(page, /"deactivate"/);
  assert.match(page, /min-w-\[1020px\]/); // wide table inside its scroll area
  // CSV guard prefixes formula starters with an apostrophe.
  assert.match(page, /\^\[=\+\\-@\]/);
  assert.match(page, /rel="noopener noreferrer"/);
});

test("orders list keeps state in the URL, shows the today strip and exports safely", () => {
  const page = read("src/pages/admin/AdminOrdersPage.tsx");
  assert.match(page, /setSearchParams\(next, \{ replace: true \}\)/);
  assert.match(page, /todaySummary/);
  assert.match(page, /Items ordered/);
  assert.match(page, /Orders shipped/);
  assert.match(page, /Orders delivered/);
  assert.match(page, /Asia\/Kolkata/);
  assert.match(page, /function csvCell/);
  assert.match(page, /\^\[=\+\\-@\]/);
  assert.match(page, /tabIndex=\{0\}/);
  assert.match(page, /onKeyDown=/);
});
