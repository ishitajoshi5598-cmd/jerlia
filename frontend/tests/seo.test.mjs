import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  absoluteUrl,
  organizationJsonLd,
  parseSiteIndexable,
  productJsonLd,
  robotsMetaContent,
} from "../src/lib/seo.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (relativePath) => readFileSync(join(root, relativePath), "utf8");

test("robots meta follows SITE_INDEXABLE and always denies private pages", () => {
  // Demo default: noindex until the flag is true.
  assert.equal(robotsMetaContent(false, false), "noindex, nofollow");
  assert.equal(robotsMetaContent(false, true), "index, follow");
  // Private pages stay noindex even when the site is indexable.
  assert.equal(robotsMetaContent(true, true), "noindex, nofollow");
  assert.equal(robotsMetaContent(true, false), "noindex, nofollow");
  // Not known yet: private pages are safe, public pages make no claim.
  assert.equal(robotsMetaContent(true, null), "noindex, nofollow");
  assert.equal(robotsMetaContent(false, null), null);
});

test("the HTML shell never hard-codes a robots tag", () => {
  assert.doesNotMatch(read("index.html"), /<meta[^>]*name="robots"/);
});

test("nginx sends a noindex header for every private route", () => {
  const conf = read("nginx/app-server.conf");
  for (const route of ["admin", "cart", "checkout", "order-confirmation", "track"]) {
    assert.match(conf, new RegExp(`location ~ \\^/\\([^)]*\\b${route}\\b[^)]*\\)`), route);
  }
  assert.match(conf, /X-Robots-Tag "noindex, nofollow" always/);
});

test("parses the SITE_INDEXABLE flag from the settings payload", () => {
  assert.equal(parseSiteIndexable({ settings: { siteIndexable: true } }), true);
  assert.equal(parseSiteIndexable({ settings: { siteIndexable: false } }), false);
  assert.equal(parseSiteIndexable({ settings: { siteIndexable: "yes" } }), null);
  assert.equal(parseSiteIndexable(null), null);
  assert.equal(parseSiteIndexable({}), null);
});

test("og:image sources become absolute URLs", () => {  assert.equal(
    absoluteUrl("/uploads/a.jpg", "https://jerlia.example"),
    "https://jerlia.example/uploads/a.jpg"
  );
  assert.equal(
    absoluteUrl("https://cdn.example.com/a.jpg", "https://jerlia.example"),
    "https://cdn.example.com/a.jpg"
  );
});

test("product JSON-LD carries USD price and availability but no reviews", () => {
  const ld = productJsonLd({
    name: "Aurora Solitaire",
    description: "A hand-set solitaire.",
    images: ["https://jerlia.example/uploads/aurora.webp"],
    url: "https://jerlia.example/rings/aurora-solitaire",
    priceCents: 129900,
    inStock: true,
  });
  assert.equal(ld["@type"], "Product");
  assert.equal(ld.name, "Aurora Solitaire");
  assert.deepEqual(ld.image, ["https://jerlia.example/uploads/aurora.webp"]);
  assert.equal(ld.offers.priceCurrency, "USD");
  assert.equal(ld.offers.price, "1299.00");
  assert.equal(ld.offers.availability, "https://schema.org/InStock");
  assert.equal(ld.offers.url, "https://jerlia.example/rings/aurora-solitaire");

  const json = JSON.stringify(ld);
  assert.equal(json.includes("review"), false);
  assert.equal(json.includes("rating"), false);
  assert.equal(json.includes("aggregateRating"), false);

  const soldOut = productJsonLd({
    name: "Aurora Solitaire",
    description: "A hand-set solitaire.",
    images: [],
    url: "https://jerlia.example/rings/aurora-solitaire",
    priceCents: 129900,
    inStock: false,
  });
  assert.equal(soldOut.offers.availability, "https://schema.org/OutOfStock");
});

test("organization JSON-LD names Jerlia with an absolute url and logo", () => {
  const ld = organizationJsonLd("https://jerlia.example/");
  assert.equal(ld["@type"], "Organization");
  assert.equal(ld.name, "Jerlia");
  assert.equal(ld.url, "https://jerlia.example/");
  assert.equal(ld.logo, "https://jerlia.example/favicon.svg");
});

test("the title hook applies the flag and defaults to indexable when the flag is on", () => {
  const source = read("src/lib/useDocumentTitle.ts");
  assert.match(source, /noindex = false/);
  assert.match(source, /robotsMetaContent\(noindex, siteIndexable\)/);
  assert.match(source, /useSiteIndexable\(\)/);
  assert.match(source, /og:image/);
  assert.match(source, /twitter:card/);
});

test("private pages always pass noindex", () => {
  const privatePages = [
    "src/pages/CartPage.tsx",
    "src/pages/CheckoutPage.tsx",
    "src/pages/TrackPage.tsx",
    "src/pages/OrderConfirmationPage.tsx",
    "src/pages/NotFoundPage.tsx",
    "src/pages/admin/AdminDashboardPage.tsx",
    "src/pages/admin/AdminLoginPage.tsx",
    "src/pages/admin/AdminProductsPage.tsx",
    "src/pages/admin/AdminOrdersPage.tsx",
    "src/pages/admin/AdminSettingsPage.tsx",
    "src/pages/admin/AdminPagesPage.tsx",
    "src/pages/admin/AdminPageEditPage.tsx",
  ];
  for (const file of privatePages) {
    assert.match(read(file), /noindex: true/, file);
  }
  const ringPage = read("src/pages/RingDetailPage.tsx");
  // Ring pages follow the same flag: only not-found forces noindex.
  assert.match(ringPage, /noindex: notFound/);
});

test("public pages declare a canonical path", () => {
  const publicPages = [
    "src/pages/HomePage.tsx",
    "src/pages/RingsPage.tsx",
    "src/pages/ShapesPage.tsx",
    "src/pages/AboutPage.tsx",
    "src/pages/RingSizeGuidePage.tsx",
    "src/components/PolicyPage.tsx",
    "src/pages/CustomPage.tsx",
    "src/pages/RingDetailPage.tsx",
  ];
  for (const file of publicPages) {
    assert.match(read(file), /canonicalPath/, file);
  }
});

test("structured data is rendered on the home and ring pages", () => {
  assert.match(read("src/pages/HomePage.tsx"), /organizationJsonLd/);
  assert.match(read("src/pages/RingDetailPage.tsx"), /productJsonLd/);
});
