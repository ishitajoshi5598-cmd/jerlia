import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFileSync(join(root, relativePath), "utf8");

test("trust marquee defaults contain only the four approved statements", () => {
  const homeApi = read("src/lib/homeApi.ts");
  const match = homeApi.match(/export const DEFAULT_TRUST_ITEMS: string\[\] = \[([\s\S]*?)\];/);
  assert.ok(match, "DEFAULT_TRUST_ITEMS should be exported");
  const items = [...match[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(items, [
    "Insured shipping to the USA",
    "Duties included at checkout",
    "Made to order in about 15 days",
    "Engraving available",
  ]);
});

test("home sections cover the required content and interactions", () => {
  const sections = read("src/components/HomeSections.tsx");
  // Announcement bar rotates messages.
  assert.match(sections, /export function AnnouncementBar/);
  // Hero slider supports video with poster, dots and reduced motion.
  assert.match(sections, /export function HeroSlider/);
  assert.match(sections, /videoUrl/);
  assert.match(sections, /posterUrl/);
  assert.match(sections, /reducedMotion/);
  // Signature spotlight uses admin-picked product/photo and from-price.
  assert.match(sections, /export function SignatureSpotlight/);
  assert.match(sections, /fromPriceCents/);
  // Product tabs use ARIA tabs and a horizontal swipe row.
  assert.match(sections, /role="tablist"/);
  assert.match(sections, /aria-selected=\{selected\}/);
  assert.match(sections, /snap-x/);
  // Shapes have a link to all shapes and per-shape links.
  assert.match(sections, /export function ShapesSection/);
  assert.match(sections, /\/rings\?shape=/);
  assert.match(sections, /\/shapes/);
  // Mosaic hides until at least three photos have images.
  assert.match(sections, /export function MomentsMosaic/);
  assert.match(sections, /withImages\.length < 3/);
  // Jerlia Way renders four steps inside an ordered list.
  assert.match(sections, /export function JerliaWaySection/);
  assert.match(sections, /<ol/);
  // FAQ accordion exposes expanded state.
  assert.match(sections, /aria-expanded=\{open\}/);
});

test("know before you say yes links to education pages without invented promises", () => {
  const sections = read("src/components/HomeSections.tsx");
  assert.match(sections, /\/ring-size-guide/);
  assert.match(sections, /to="\/shapes"/);
  assert.match(sections, /export function KnowBeforeYouSay/);
  const quizLike = /warranty|lifetime guarantee|certified/i;
  assert.doesNotMatch(sections, quizLike);
});

test("ring detail page uses the Midnight Sapphire gallery, lightbox, ships-by and story band", () => {
  const page = read("src/pages/RingDetailPage.tsx");
  assert.match(page, /lg:grid-cols-\[minmax\(0,3fr\)_minmax\(0,2fr\)\]/);
  assert.match(page, /lg:sticky/);
  assert.match(page, /aria-modal="true"/);
  assert.match(page, /shipsByLabel\(product\.dispatchDays\)/);
  assert.match(page, /\{shipsByText\}/);
  assert.match(page, /Duties shown at checkout/);
  assert.match(page, /id="ring-story-heading"/);
  assert.match(page, /Touch|onTouchStart/);
  assert.match(page, /Escape/);
  assert.match(page, /GalleryProductCard/);
});

test("product card switches metal swatch images and shows from-price", () => {
  const card = read("src/components/GalleryProductCard.tsx");
  assert.match(card, /fromPriceCents/);
  assert.match(card, /const lowestPrice = fromPriceCents\(product\)/);
  assert.match(card, /gallery-card-img-hover/);
  assert.match(card, /aria-pressed=\{selected\}/);
  const css = read("src/index.css");
  assert.match(css, /\.gallery-card:hover \.gallery-card-img-hover/);
  assert.match(css, /\.gallery-card:focus-within \.gallery-card-img-hover/);
});
