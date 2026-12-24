import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFileSync(join(root, relativePath), "utf8");

test("home page renders its sections in order", () => {
  const home = read("src/pages/HomePage.tsx");

  for (const retired of [
    "TrustMarquee",
    "QuoteBand",
    "ShopByStyle",
    "KnowBeforeYouSay",
    "ReviewsSection",
    "ProductTabsSection",
    "ShapesSection",
    "JerliaWaySection",
    "CreateYourRingSection",
    "JourneyPromiseSection",
    "BudgetSection",
    "SignatureSpotlight",
    "MomentsMosaic",
    "builderShapes",
    "budgetTiles",
    "BrandStatement",
  ]) {
    assert.doesNotMatch(home, new RegExp(retired));
  }

  const order = [
    "<AnnouncementBar",
    "<HeroSlider",
    "<ShapeRow",
    "<NewInSection",
    "<RingApartSection",
    "<MadeToOrderSection",
    "<GiftGuideSection",
    "<QuestionsSection",
  ];
  let last = -1;
  for (const token of order) {
    const index = home.indexOf(token);
    assert.ok(index > last, `${token} should appear after the previous home section`);
    last = index;
  }

  // Reviews still load with the home content but are not rendered.
  assert.match(home, /type HomeContent/);
});

test("retired Midnight Sapphire home components are gone from the package", () => {
  const sections = read("src/components/HomeSections.tsx");
  const shop = read("src/components/HomeShopSections.tsx");
  for (const gone of [
    "SignatureSpotlight",
    "MomentsMosaic",
    "BrandStatement",
    "CreateYourRingSection",
    "JourneyPromiseSection",
  ]) {
    assert.doesNotMatch(sections, new RegExp(gone));
    assert.doesNotMatch(shop, new RegExp(gone));
    assert.doesNotMatch(sections, new RegExp(`export function ${gone}`));
    assert.doesNotMatch(shop, new RegExp(`export function ${gone}`));
  }
  assert.doesNotMatch(shop, /export function BudgetSection/);
  assert.match(shop, /export function GiftGuideSection/);
});

test("admin home editor keeps every section's fields, including hidden ones", () => {
  const admin = read("src/pages/admin/AdminHomePage.tsx");
  const editors = read("src/pages/admin/AdminHomeEditors.tsx");

  // Fields for sections that remain on the page.
  assert.match(admin, /home-badge-text/);
  assert.match(admin, /badgeText/);
  assert.match(admin, /home-newsletter-image/);
  assert.match(admin, /newsletterImageUrl/);
  assert.match(editors, /READY_TO_SHIP/);

  // Data and editors for sections that are no longer rendered are retained.
  assert.match(admin, /home-quote-text/);
  assert.match(admin, /home-quote-image/);
  assert.match(admin, /quoteText/);
  assert.match(admin, /quoteImageUrl/);
  for (const id of ["home-engraving-heading", "home-gift-guide-heading"]) {
    assert.match(admin, new RegExp(id));
  }
  for (const editor of [
    "AnnouncementMessagesEditor",
    "HeroSlidesEditor",
    "TrustItemsEditor",
    "ProductTabsEditor",
    "JerliaWayEditor",
    "FaqEditor",
  ]) {
    assert.match(admin, new RegExp(editor));
  }

  // No old-look-only controls were deleted from the admin.
  for (const retired of [
    "journeyPromiseEnabled",
    "createRingHeading",
    "home-create-ring-heading",
    "Signature ring spotlight",
    "Shop by budget",
    "Craftsmanship feature",
    "Moments mosaic",
  ]) {
    assert.doesNotMatch(admin, new RegExp(retired));
  }
});

test("ring detail pages still render the promise and timeline sections", () => {
  const ringDetail = read("src/pages/RingDetailPage.tsx");
  assert.match(ringDetail, /<PromiseSection/);
  assert.match(ringDetail, /<TimelineSection/);
});
