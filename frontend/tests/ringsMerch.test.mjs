import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFileSync(join(root, relativePath), "utf8");

test("/rings has a desktop filter column, a phone bottom sheet and a 3-column card grid", () => {
  const page = read("src/pages/RingsPage.tsx");

  // Left column on desktop with the shape illustrations as filter buttons.
  assert.match(page, /lg:grid-cols-\[240px_minmax\(0,1fr\)\]/);
  assert.match(page, /aria-label="Shape"/);
  assert.match(page, /<ShapeIcon/);
  assert.match(page, /availableMetals\.map/);
  assert.match(page, /aria-label="Minimum price in US dollars"/);
  assert.match(page, /SIZE_OPTIONS\.map/);

  // Result count and sort at the top.
  assert.match(page, /id="rings-sort"/);
  assert.match(page, /SORT_OPTIONS\.map/);
  assert.match(page, /aria-live="polite"/);

  // Phone filters are a bottom sheet with a live "Show N rings" button.
  assert.match(page, /absolute inset-x-0 bottom-0/);
  assert.match(page, /Show \{applyButtonCount\}/);

  // Three columns on desktop, two on phones, editorial tile every 9 products.
  assert.match(page, /grid-cols-2[^"]*lg:grid-cols-3/);
  assert.match(page, /position % 9 === 0/);

  // Style tiles only render when a ring in that style has a real photo.
  assert.match(page, /filter\(\(tile\) => tile\.count > 0 && tile\.imageUrl\)/);
});

test("ring page keeps the product gallery and offers the new buy box", () => {
  const page = read("src/pages/RingDetailPage.tsx");

  // Breadcrumb is Home / Rings / Shape only.
  assert.match(page, /<Link to="\/rings"/);
  assert.match(page, /\{formatShape\(product\.shape\)\}/);
  assert.doesNotMatch(page, /\{product\.name\}\s*<\/li>\s*<\/ol>/);

  // Name and price hierarchy.
  assert.match(page, /text-\[28px\][^"]*sm:text-\[32px\]/);
  assert.match(page, /aria-live="polite"/);

  // Options are full-width button grids with thumb-sized targets.
  const pickers = read("src/components/RingOptionPickers.tsx");
  assert.match(page, /<MetalPicker/);
  assert.match(page, /<PurityPicker/);
  assert.match(page, /<CaratPicker/);
  assert.match(page, /<SizePicker/);
  assert.match(pickers, /aria-label="Metal colour"/);
  assert.match(pickers, /min-h-\[48px\]/);
  assert.match(pickers, /min-h-\[72px\]/);
  assert.doesNotMatch(pickers, /truncate/);

  // Buy actions.
  assert.match(page, /Add to bag/);
  assert.match(page, /Buy now/);
  assert.match(page, /className="btn-secondary w-full"/);

  // Two facts with line icons.
  // No arrival or dispatch estimate beside the buy buttons.
  assert.doesNotMatch(page, /Dispatch in|DeliveryCheck/);
  assert.match(page, /Insured shipping to the USA/);
  assert.match(page, /Duties shown at checkout/);
  assert.match(page, /<TrustLineIcon name="shield"/);

  // Care and shipping open in place, under the facts.
  assert.match(page, /<RingDisclosure title="Care">/);
  assert.match(page, /<RingDisclosure title="Shipping and returns">/);
  assert.doesNotMatch(page, /role="tablist"/);

  // Pairs well with and the sticky phone bar.
  assert.match(page, /<PairItWithSection/);
  assert.match(page, /fixed inset-x-0 bottom-0/);
});

test("cartoon ring SVGs are never rendered", () => {
  const header = read("src/components/Header.tsx");
  const page = read("src/pages/RingDetailPage.tsx");
  const card = read("src/components/GalleryProductCard.tsx");
  const helper = read("src/lib/responsiveImage.ts");

  assert.match(helper, /isPlaceholderRingImage/);
  assert.doesNotMatch(header, /\/images\/rings\//);
  assert.doesNotMatch(page, /\/images\/rings\//);
  assert.match(card, /isPlaceholderRingImage/);
  assert.match(card, /<ShapeIcon shape=\{product\.shape \?\? ""\}/);
});

test("home made-to-order step 03 is one line built from store settings", () => {
  const sections = read("src/components/HomeSections.tsx");
  assert.match(sections, /index === 2 \?/);
  assert.match(sections, /notes\[2\]/);
  assert.match(sections, /from \$\{formatPriceCents\(shippingCents\)\}/);
  assert.match(sections, /Duties\$\{dutyPercent/);
  assert.match(sections, /are shown at checkout/);
});
