import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFileSync(join(root, relativePath), "utf8");

test("home defaults match the Atelier Brass brief", () => {
  const homeApi = read("src/lib/homeApi.ts");

  const trust = homeApi.match(/export const DEFAULT_TRUST_ITEMS: string\[\] = \[([\s\S]*?)\];/);
  assert.ok(trust, "DEFAULT_TRUST_ITEMS should be exported");
  const items = [...trust[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(items, [
    "Insured shipping to the USA",
    "Duties included at checkout",
    "Made to order in about 15 days",
    "Engraving available",
  ]);

  assert.match(
    homeApi,
    /export const DEFAULT_BADGE_TEXT = "MADE TO ORDER \u2022 HANDCRAFTED \u2022 INSURED TO THE USA \u2022";/
  );
  assert.match(homeApi, /export const DEFAULT_QUOTE_TEXT = "Some things are meant to be kept\.";/);

  const tabs = homeApi.match(/export const DEFAULT_PRODUCT_TABS: ProductTabSetting\[\] = \[([\s\S]*?)\];/);
  assert.ok(tabs, "DEFAULT_PRODUCT_TABS should be exported");
  const labels = [...tabs[1].matchAll(/label: "([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(labels, ["New in", "Engagement", "Bands", "Ready to ship"]);
  assert.match(tabs[1], /source: "READY_TO_SHIP"/);

  const hero = homeApi.match(/export const DEFAULT_HERO_SLIDES: HeroSlide\[\] = \[([\s\S]*?)\n\];/);
  assert.ok(hero, "DEFAULT_HERO_SLIDES should be exported");
  assert.match(hero[1], /headline: "Heirlooms, begun today\."/);
  assert.match(hero[1], /primaryCtaLabel: "Shop rings"/);
  assert.match(hero[1], /secondaryCtaLabel: "Find your shape"/);
});

test("home sections cover the required Atelier content and interactions", () => {
  const sections = read("src/components/HomeSections.tsx");
  const shop = read("src/components/HomeShopSections.tsx");
  const atelier = read("src/components/Atelier.tsx");

  // Reusable arch motif, placeholder and ornament.
  assert.match(atelier, /export function ArchFrame/);
  assert.match(atelier, /export function ArchPlaceholder/);
  assert.match(atelier, /export function Ornament/);
  assert.match(atelier, /export function HeroHeadline/);
  assert.match(atelier, /export function ChapterLabel/);
  const css = read("src/index.css");
  assert.match(css, /border-radius: 999px 999px 0\.375rem 0\.375rem/);

  // 1. Announcement bar rotates messages on brass.
  assert.match(sections, /export function AnnouncementBar/);
  assert.match(sections, /bg-brass text-linen/);
  assert.match(sections, /reducedMotion/);

  // 2. Hero slider: arch, video + poster, static badge, chapter split headline.
  assert.match(sections, /export function HeroSlider/);
  assert.match(sections, /videoUrl/);
  assert.match(sections, /posterUrl/);
  assert.match(sections, /<ArchFrame/);
  assert.match(sections, /hero-badge-circle/);
  assert.doesNotMatch(sections, /orbit-spin/);
  assert.match(sections, /<HeroHeadline/);
  assert.match(sections, /bg-lime text-olive/);
  assert.match(sections, /loading=\{index === 0 \? "eager" : "lazy"\}/);

  // 3. Trust ribbon on olive-night with lime text, held still.
  assert.match(sections, /export function TrustMarquee/);
  assert.match(sections, /bg-olive py-4 text-lime/);
  assert.doesNotMatch(sections, /marquee-track/);

  // 4. Shape circle: active products, aria-pressed, drawn ring line, mobile chips.
  assert.match(sections, /export function ShapesSection/);
  assert.match(sections, /shapeProducts/);
  assert.match(sections, /aria-pressed=\{isSelected\}/);
  assert.match(sections, /r="43"/);
  assert.doesNotMatch(sections, /ring-draw/);
  assert.match(sections, /\/rings\?shape=/);
  assert.match(sections, /CHAPTER I/);
  assert.match(sections, /Choose your/);

  // 5. Collection tabs: lime underline and swipeable row.
  assert.match(sections, /export function ProductTabsSection/);
  assert.match(sections, /role="tablist"/);
  assert.match(sections, /aria-selected=\{selected\}/);
  assert.match(sections, /snap-x/);
  assert.match(sections, /tabs-lime/);
  assert.match(sections, /CHAPTER II/);

  // 6. Quote band: parallax image and 55% olive overlay.
  assert.match(sections, /export function QuoteBand/);
  assert.match(sections, /quote-parallax-img/);
  assert.match(sections, /bg-olive\/\[0\.55\]/);
  assert.match(sections, /font-accent/);
  assert.match(sections, /h-\[70vh\]/);
  assert.match(sections, /min-h-\[420px\]/);
  assert.match(sections, /max-h-\[760px\]/);
  assert.match(sections, /top-\[-8%\]/);
  assert.match(sections, /h-\[116%\]/);
  assert.match(sections, /max-w-\[900px\]/);
  assert.match(sections, /quote-parallax-img absolute left-0 top-\[-8%\]/);

  // 7. Shop by style: staggered arch tiles + chapter label.
  assert.match(sections, /export function ShopByStyle/);
  assert.match(sections, /style-stagger/);
  assert.match(sections, /CHAPTER III/);
  assert.match(sections, /staggered|style-stagger/);

  // 8. From our atelier: four numbered steps with {dispatchDays} formatting.
  assert.match(sections, /export function JerliaWaySection/);
  assert.match(sections, /CHAPTER IV/);
  assert.match(sections, /<ol/);
  assert.match(sections, /formatLeadTime\(step\.title, dispatchDays\)/);
  assert.match(sections, /ROMAN_NUMERALS/);

  // 9. Engraving on olive-night with lime CTA.
  assert.match(shop, /export function EngravingSection/);
  assert.match(shop, /bg-olive/);
  assert.match(shop, /btn-on-dark/);
  assert.match(shop, /<textPath/);

  // 10. Gift guide on linen with arch image.
  assert.match(shop, /export function GiftGuideSection/);
  assert.match(shop, /id="gift-guide"/);
  assert.match(shop, /<ArchFrame/);

  // 11. Know before you say yes: 3 education cards + FAQ accordion.
  assert.match(sections, /export function KnowBeforeYouSay/);
  assert.match(sections, /Ring size guide/);
  assert.match(sections, /Diamond shapes/);
  assert.match(sections, /Ring care/);
  assert.match(sections, /aria-expanded=\{open\}/);
  assert.match(sections, /formatLeadTime\(faq\.answer, dispatchDays\)/);
});

test("know before you say yes links to education pages without invented promises", () => {
  const sections = read("src/components/HomeSections.tsx");
  const shop = read("src/components/HomeShopSections.tsx");
  assert.match(sections, /\/ring-size-guide/);
  assert.match(sections, /href: "\/shapes"/);
  assert.match(sections, /export function KnowBeforeYouSay/);
  const combined = sections + shop;
  const invented = /warranty|lifetime guarantee|certified|conflict[- ]free|30[- ]day returns/i;
  assert.doesNotMatch(combined, invented);
});

test("quote layers stay behind text and engraving lettering follows the band", () => {
  const css = read("src/index.css");
  const sections = read("src/components/HomeSections.tsx");
  const shop = read("src/components/HomeShopSections.tsx");

  // Grain must not rewrite the positioning or negative z-index utilities of
  // the quote image and overlay.
  assert.match(css, /\.grain-olive > :not\(\.absolute\)/);
  assert.doesNotMatch(css, /\.grain-olive > \*/);
  assert.match(sections, /quote-parallax-img absolute left-0 top-\[-8%\] -z-10 h-\[116%\] w-full max-w-none object-cover/);
  assert.match(sections, /<div className="absolute inset-0 -z-10 bg-olive\/\[0\.55\]"/);

  // Engraving text follows the upper elliptical arc of the band, is clipped
  // to the band annulus and has a lime-gold fallback outside the band.
  assert.match(shop, /d="M 52 160 A 208 106 0 0 1 468 160"/);
  assert.match(shop, /<clipPath id="home-engraving-band-clip">/);
  assert.match(shop, /fill="#D4D08A"/);
  assert.match(shop, /fill="#3D320A"[\s\S]*?clipPath="url\(#home-engraving-band-clip\)"/);
  assert.match(shop, /opacity=\{placeholderPreview \? 0\.6 : 1\}/);
  assert.match(shop, /trimmed\.length > 0 \? trimmed : "J & A 2027"/);
});

test("engraving and gift guide anchors exist for header links", () => {
  const shop = read("src/components/HomeShopSections.tsx");
  assert.match(shop, /<section\s+id="engraving"/);
  assert.match(shop, /<section\s+id="gift-guide"/);
});

test("newsletter sits on brass with linen text and an arch image", () => {
  const newsletter = read("src/components/NewsletterSignup.tsx");
  assert.match(newsletter, /bg-brass/);
  assert.match(newsletter, /text-linen/);
  assert.match(newsletter, /<ArchFrame/);
  assert.match(newsletter, /<ArchPlaceholder/);
});

test("ring detail page keeps the 60/40 gallery, lightbox, ships-by and story band", () => {
  const page = read("src/pages/RingDetailPage.tsx");
  assert.match(page, /lg:grid-cols-\[minmax\(0,3fr\)_minmax\(0,2fr\)\]/);
  assert.match(page, /lg:sticky/);
  assert.match(page, /aria-modal="true"/);
  assert.match(page, /shipsByLabel\(product\.dispatchDays\)/);
  assert.match(page, /Duties shown at checkout/);
  assert.match(page, /id="ring-story-heading"/);
  assert.match(page, /onTouchStart/);
  assert.match(page, /Escape/);
  assert.match(page, /PromiseSection/);
  assert.match(page, /TimelineSection/);
  assert.match(page, /PairItWithSection/);
  assert.match(page, /arch-frame|ArchFrame/);
  assert.match(page, /hideBackLink/);
});

test("product card morphs its parchment well to an arch, switches swatch images and shows from-price", () => {
  const card = read("src/components/GalleryProductCard.tsx");
  const css = read("src/index.css");
  assert.match(card, /aspect-\[4\/5\]/);
  assert.match(card, /fromPriceCents/);
  assert.match(card, /const lowestPrice = fromPriceCents\(product\)/);
  assert.match(card, /image\.metal === activeMetal/);
  assert.match(card, /const primaryImage = taggedImage \?\? baseImage/);
  assert.match(card, /gallery-card-img-hover/);
  assert.match(card, /aria-pressed=\{selected\}/);
  assert.match(card, /bg-lime[^"]*text-olive/);
  assert.match(card, /primaryUrl \?/);
  assert.match(css, /\.gallery-card:hover \.gallery-card-well/);
  assert.match(css, /\.gallery-card:focus-within \.gallery-card-well/);
  assert.match(css, /border-top-left-radius: 999px/);
  assert.match(css, /\.gallery-card:hover \.gallery-card-img-hover/);
});

test("motion is CSS/hooks only, transform/opacity based and disabled for reduced motion", () => {
  const css = read("src/index.css");
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /\.hero-slide/);
  assert.match(css, /\.quote-parallax-img/);
  assert.match(css, /\.page-enter/);
  // Decorative loops are gone; storefront buttons use a plain colour hover.
  assert.doesNotMatch(css, /\.orbit-spin/);
  assert.doesNotMatch(css, /\.reveal/);
  assert.doesNotMatch(css, /@keyframes marquee/);
  assert.match(css, /\.storefront :is\(\.btn-primary/);
  assert.match(css, /\.storefront \.btn-primary:hover/);
  // Admin keeps the original sliding-fill button.
  assert.match(css, /\.btn-primary:hover::before/);
  assert.match(css, /transform: translate3d\(-101%, 0, 0\)/);
  // No heavy animation library is pulled in for motion.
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

test("fonts are self-hosted via @fontsource only", () => {
  const pkg = JSON.parse(read("package.json"));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  assert.ok(deps["@fontsource/marcellus"], "@fontsource/marcellus should be installed");
  assert.ok(deps["@fontsource/manrope"], "@fontsource/manrope should be installed");
  assert.ok(
    deps["@fontsource/cormorant-garamond"],
    "@fontsource/cormorant-garamond should be installed"
  );
  assert.equal(deps["@fontsource/bodoni-moda"], undefined);
  assert.equal(deps["@fontsource/jost"], undefined);

  const main = read("src/main.tsx");
  assert.match(main, /@fontsource\/marcellus/);
  assert.match(main, /@fontsource\/manrope/);
  assert.match(main, /@fontsource\/cormorant-garamond/);
  const html = read("index.html");
  assert.doesNotMatch(html, /fonts\.googleapis|fonts\.gstatic/);
});
