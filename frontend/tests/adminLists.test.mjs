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

test("orders headings and cells come from one column list", () => {
  const columns = read("src/lib/adminOrderColumns.ts");
  const headings = [...columns.matchAll(/heading: "([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(headings, [
    "Order",
    "Date",
    "Customer",
    "Fulfil by",
    "Items",
    "Total",
    "Payment",
    "Fulfilment",
    "Delivery status",
    "Delivery method",
  ]);
  const page = read("src/pages/admin/AdminOrdersPage.tsx");
  assert.match(page, /visibleColumns\.map\(\(column\) => \(\s*<th/);
  assert.match(page, /visibleColumns\.map\(\(column\) => \(\s*<td/);
  assert.match(page, /ORDER_CELLS\[column\.key\]\(order\)/);
});

test("admin table scroll wrappers are positioned so sr-only text cannot widen the page", () => {
  const expectations = [
    ["src/pages/admin/AdminProductsPage.tsx", /relative mt-4 hidden overflow-x-auto/],
    ["src/pages/admin/AdminOrdersPage.tsx", /relative mt-4 hidden max-h-\[70vh\] overflow-auto/],
    ["src/pages/admin/AdminCustomersPage.tsx", /relative mt-6 overflow-x-auto/],
    ["src/pages/admin/AdminCustomerDetailPage.tsx", /relative mt-6 overflow-x-auto/],
    ["src/pages/admin/AdminOrderDetailPage.tsx", /relative mt-4 overflow-x-auto/],
    ["src/pages/admin/AdminHomePage.tsx", /relative mt-6 overflow-x-auto/],
  ];
  for (const [page, pattern] of expectations) assert.match(read(page), pattern, page);

  // Phones get product cards instead of the wide table.
  const products = read("src/pages/admin/AdminProductsPage.tsx");
  assert.match(products, /md:hidden/);
  assert.match(products, /hidden overflow-x-auto[^"]*md:block/);
});

test("conversion rate waits for enough visits and flags a bad ratio", () => {
  const dashboard = read("src/pages/admin/AdminDashboardPage.tsx");
  assert.match(dashboard, /uniqueVisits >= 50/);
  assert.match(dashboard, /Collecting visit data/);
  assert.match(dashboard, /Check data/);
  assert.match(dashboard, /windowFrom/);
});

test("customer links use opaque ids, never emails", () => {
  const list = read("src/pages/admin/AdminCustomersPage.tsx");
  assert.match(list, /\/admin\/customers\/\$\{encodeURIComponent\(customer\.id\)\}/);
  assert.doesNotMatch(list, /customers\/\$\{[^}]*email/i);
  const detail = read("src/pages/admin/AdminCustomerDetailPage.tsx");
  assert.match(detail, /adminGetCustomer\(id\)/);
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
