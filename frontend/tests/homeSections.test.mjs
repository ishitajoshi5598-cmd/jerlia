import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFileSync(join(root, relativePath), "utf8");

test("home sections follow the Jerlia Blue editorial brief", () => {
  const sections = read("src/components/HomeSections.tsx");
  const shop = read("src/components/HomeShopSections.tsx");
  const questions = read("src/components/QuestionsSection.tsx");
  const footer = read("src/components/Footer.tsx");
  const css = read("src/index.css");

  // Announcement bar: midnight ground, paper text.
  assert.match(sections, /export function AnnouncementBar/);
  assert.match(sections, /bg-midnight text-paper/);
  assert.match(sections, /reducedMotion/);

  // Hero: 5/7 asymmetric split, no arch, no rotating badge, underlined word.
  assert.match(sections, /export function HeroSlider/);
  assert.match(sections, /<HeroHeadline/);
  assert.match(sections, /lg:grid-cols-12/);
  assert.match(sections, /lg:col-span-5/);
  assert.match(sections, /lg:col-span-7/);
  assert.match(sections, /loading=\{index === 0 \? "eager" : "lazy"\}/);
  assert.doesNotMatch(sections, /ArchFrame|hero-badge-circle|hero-rise|ChapterLabel/);

  // Shape row: the twelve line illustrations with names and counts.
  assert.match(sections, /export function ShapeRow/);
  assert.match(sections, /SHAPE_OPTIONS/);
  assert.match(sections, /<StoneDrawing/);
  assert.match(sections, /overflow-x-auto/);
  assert.match(sections, /countFor\(shape\.value\)/);

  // New in: four cards + view-all link.
  assert.match(sections, /export function NewInSection/);
  assert.match(sections, /<GalleryProductCard/);
  assert.match(sections, /newIn\.slice\(0, 4\)/);
  assert.match(sections, /View all rings/);

  // Made to order: three steps with the real dispatch/shipping/duty numbers.
  assert.match(sections, /export function MadeToOrderSection/);
  assert.match(sections, /<ol/);
  assert.match(sections, /formatLeadTime\(step\.title, dispatchDays\)/);
  assert.match(sections, /dispatchDays/);
  assert.match(sections, /shippingCents/);
  assert.match(sections, /dutyPercent/);
  assert.match(sections, /formatPriceCents/);
  assert.match(sections, /Duties/);

  // Gift guide: mist ground, three photo cards, anchor kept for header links.
  assert.match(shop, /export function GiftGuideSection/);
  assert.match(shop, /id="gift-guide"/);
  assert.match(shop, /bg-mist/);
  assert.match(shop, /links\.map/);
  assert.doesNotMatch(shop, /ArchFrame|Ornament/);

  // Questions close the page; the letter sign-up lives in the footer.
  assert.match(questions, /export function QuestionsSection/);
  assert.match(footer, /<NewsletterForm/);
  assert.match(questions, /faqs\.slice\(0, 4\)/);
  assert.match(questions, /aria-expanded=\{open\}/);
  assert.match(questions, /lg:grid-cols-12/);
  assert.match(questions, /formatLeadTime\(faq\.answer, dispatchDays\)/);

  // Ornaments that the brief removes are not in the storefront components.
  for (const banned of ["&#9670;", "Chapter I", "CHAPTER I", "grain-olive", "arch-frame"]) {
    assert.doesNotMatch(sections + shop + questions, new RegExp(banned));
  }
  assert.doesNotMatch(css, /\.arch-frame|\.arch-placeholder|\.grain-olive/);
});

test("hero heading underlines one word and headlines stay short", () => {
  const atelier = read("src/components/Atelier.tsx");
  const homeApi = read("src/lib/homeApi.ts");
  assert.match(atelier, /export function HeroHeadline/);
  assert.match(atelier, /<HeroUnderline/);
  assert.match(atelier, /words\.map/);
  assert.match(homeApi, /headline: "/);
  // Six words at most in the shipped hero default.
  const headline = homeApi.match(/heroHeadline: "([^"]+)"/)?.[1] ?? "";
  assert.ok(headline.split(/\s+/).filter(Boolean).length <= 6, `hero headline is too long: ${headline}`);
});

test("ring detail page keeps the 60/40 gallery, lightbox, ships-by and one facts section", () => {
  const page = read("src/pages/RingDetailPage.tsx");
  assert.match(page, /lg:grid-cols-\[minmax\(0,3fr\)_minmax\(0,2fr\)\]/);
  assert.match(page, /lg:sticky/);
  assert.match(page, /aria-modal="true"/);
  assert.match(page, /Dispatch in \{product\.dispatchDays\} days/);
  assert.match(page, /Insured shipping to the USA/);
  assert.match(page, /Duties shown at checkout/);
  assert.match(page, /<RingGallery/);
  assert.match(read("src/components/RingGallery.tsx"), /snap-mandatory/);
  assert.match(page, /<RingFacts/);
  // The dark band that repeated the ring name is gone.
  assert.doesNotMatch(page, /ring-story-heading/);
  assert.match(page, /onTouchStart/);
  assert.match(page, /Escape/);
  assert.match(page, /PromiseSection/);
  assert.match(page, /TimelineSection/);
  assert.match(page, /PairItWithSection/);
  assert.match(page, /hideBackLink/);
});

test("product card: square mist well, second image on hover, swatches and champagne price rule", () => {
  const card = read("src/components/GalleryProductCard.tsx");
  const css = read("src/index.css");
  assert.match(card, /aspect-square/);
  assert.match(card, /bg-mist/);
  assert.match(card, /fromPriceCents/);
  assert.match(card, /const lowestPrice = fromPriceCents\(product\)/);
  assert.match(card, /image\.metal === activeMetal/);
  assert.match(card, /const primaryImage = taggedImage \?\? baseImage/);
  assert.match(card, /gallery-card-img-hover/);
  assert.match(card, /aria-pressed=\{selected\}/);
  assert.match(card, /text-\[18px\]/);
  assert.match(card, /text-\[13px\]/);
  assert.match(card, /after:bg-champagne/);
  assert.match(card, /h-3 w-3/);
  assert.match(card, /border-blue/);
  assert.match(css, /\.gallery-card:hover \.gallery-card-img-hover/);
  assert.match(css, /scale\(1\.03\)/);
  assert.doesNotMatch(css, /border-top-left-radius: 999px/);
});

test("motion is limited to hover zoom, gallery transitions and menus", () => {
  const css = read("src/index.css");
  const sections = read("src/components/HomeSections.tsx");
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /\.gallery-card-img-hover/);
  assert.match(sections, /transition-opacity/);
  // Decorative loops and reveal animations are gone.
  assert.doesNotMatch(css, /@keyframes marquee/);
  assert.doesNotMatch(css, /@keyframes heroRise/);
  assert.doesNotMatch(css, /\.reveal/);
  assert.doesNotMatch(css, /\.hero-slide/);
  assert.doesNotMatch(css, /orbit-spin/);
  // No animation library is pulled in for motion.
  const pkg = JSON.parse(read("package.json"));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  for (const banned of ["framer-motion", "gsap", "motion", "react-spring", "aos"]) {
    assert.equal(deps[banned], undefined, `${banned} should not be a dependency`);
  }
});

test("home page scrolls to deep-linked sections once editable content mounts", () => {
  const page = read("src/pages/HomePage.tsx");
  assert.match(page, /useLocation/);
  assert.match(page, /deepLinkHandledRef/);
  assert.match(page, /belowFoldReady \|\| deepLinkHandledRef\.current/);
  assert.match(page, /document\.getElementById\(id\)/);
  assert.match(page, /scrollIntoView/);
  assert.match(page, /behavior: "instant"/);
});

test("fonts are self-hosted Castoro + Hanken Grotesk via @fontsource only", () => {
  const pkg = JSON.parse(read("package.json"));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  assert.ok(deps["@fontsource/castoro"], "Castoro should be installed");
  assert.ok(deps["@fontsource-variable/hanken-grotesk"], "Hanken Grotesk should be installed");
  assert.equal(deps["@fontsource-variable/fraunces"], undefined);
  assert.equal(deps["@fontsource/inter"], undefined);
  assert.equal(deps["@fontsource/marcellus"], undefined);
  assert.equal(deps["@fontsource/manrope"], undefined);
  assert.equal(deps["@fontsource/cormorant-garamond"], undefined);

  const main = read("src/main.tsx");
  assert.match(main, /@fontsource\/castoro/);
  assert.match(main, /@fontsource-variable\/hanken-grotesk/);
  const html = read("index.html");
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic/);
  const css = read("src/index.css");
  assert.match(css, /--font-display: "Castoro"/);
  assert.match(css, /--font-sans: "Hanken Grotesk Variable"/);
  assert.doesNotMatch(css, /Marcellus|Cormorant|Manrope|Fraunces/);
});
