import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFileSync(join(root, relativePath), "utf8");

test("home page no longer renders the ring builder, journey/promise or budget block", () => {
  const home = read("src/pages/HomePage.tsx");
  assert.doesNotMatch(home, /CreateYourRingSection/);
  assert.doesNotMatch(home, /JourneyPromiseSection/);
  assert.doesNotMatch(home, /builderShapes/);
  assert.doesNotMatch(home, /BudgetSection/);
  assert.doesNotMatch(home, /brand statement/i);
  assert.doesNotMatch(home, /BrandStatement/);
  // The kept and redesigned home sections render.
  assert.match(home, /<AnnouncementBar/);
  assert.match(home, /<HeroSlider/);
  assert.match(home, /<TrustMarquee/);
  assert.match(home, /<ShopByStyle/);
  assert.match(home, /<SignatureSpotlight/);
  assert.match(home, /<ProductTabsSection/);
  assert.match(home, /<ShapesSection/);
  assert.match(home, /<MomentsMosaic/);
  assert.match(home, /<JerliaWaySection/);
  assert.match(home, /<EngravingSection/);
  assert.match(home, /<GiftGuideSection/);
  assert.match(home, /<KnowBeforeYouSay/);
  assert.match(home, /<NewsletterSignup/);
});

test("home sections render in the Midnight Sapphire order", () => {
  const home = read("src/pages/HomePage.tsx");
  const order = [
    "<AnnouncementBar",
    "<HeroSlider",
    "<TrustMarquee",
    "<ShopByStyle",
    "<SignatureSpotlight",
    "<ProductTabsSection",
    "<ShapesSection",
    "<MomentsMosaic",
    "<JerliaWaySection",
    "<EngravingSection",
    "<GiftGuideSection",
    "<KnowBeforeYouSay",
    "<NewsletterSignup",
  ];
  let last = -1;
  for (const token of order) {
    const index = home.indexOf(token);
    assert.ok(index > last, `${token} should appear after the previous home section`);
    last = index;
  }
});

test("removed home builder and journey/promise components are gone", () => {
  const sections = read("src/components/HomeShopSections.tsx");
  assert.doesNotMatch(sections, /export function CreateYourRingSection/);
  assert.doesNotMatch(sections, /export function JourneyPromiseSection/);
  assert.match(sections, /export function BudgetSection/);
  assert.match(sections, /export function EngravingSection/);
  assert.match(sections, /export function GiftGuideSection/);
});

test("home sections expose engraving and gift guide anchors", () => {
  const sections = read("src/components/HomeShopSections.tsx");
  assert.match(sections, /<section\s+id="engraving"/);
  assert.match(sections, /<section\s+id="gift-guide"/);
});

test("admin home editor no longer exposes removed section controls", () => {
  const admin = read("src/pages/admin/AdminHomePage.tsx");
  assert.doesNotMatch(admin, /journeyPromiseEnabled/);
  assert.doesNotMatch(admin, /createRingHeading/);
  assert.doesNotMatch(admin, /home-create-ring-heading/);
  assert.match(admin, /home-engraving-heading/);
});

test("ring detail pages still render the promise and timeline sections", () => {
  const ringDetail = read("src/pages/RingDetailPage.tsx");
  assert.match(ringDetail, /<PromiseSection/);
  assert.match(ringDetail, /<TimelineSection/);
});
