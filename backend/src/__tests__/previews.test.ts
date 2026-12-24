import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { resetAndSeedTestDb, disconnectTestDb, prisma } from "./helpers";
import {
  escapeHtml,
  jpegPhotoVariant,
  ogImageUrl,
  truncateText,
} from "../lib/linkPreviews";

let app: import("express").Express;

const TEST_SITE_URL = "https://jerlia.test";
const previousSiteUrl = process.env.SITE_URL;
const previousFrontendUrl = process.env.FRONTEND_URL;
const previousIndexable = process.env.SITE_INDEXABLE;

function setSiteUrl(value: string | undefined) {
  if (value === undefined) delete process.env.SITE_URL;
  else process.env.SITE_URL = value;
}

function metaContent(html: string, key: string): string | null {
  const match = html.match(new RegExp(`<meta property="${key}" content="([^"]*)"`));
  return match ? match[1] : null;
}

describe("link preview helpers", () => {
  it("builds the 1200w JPEG variant only for uploaded original photos", () => {
    expect(jpegPhotoVariant("/uploads/ring.webp")).toBe("/uploads/ring-1200w.jpg");
    expect(jpegPhotoVariant("/uploads/ring.png")).toBe("/uploads/ring-1200w.jpg");
    expect(jpegPhotoVariant("/uploads/ring-800w.webp")).toBeNull();
    expect(jpegPhotoVariant("/images/rings/ring.svg")).toBeNull();
    expect(jpegPhotoVariant(null)).toBeNull();
    expect(ogImageUrl("/uploads/ring.webp", "https://jerlia.test")).toBe(
      "https://jerlia.test/uploads/ring-1200w.jpg"
    );
    expect(ogImageUrl("/images/rings/ring.svg", "https://jerlia.test")).toBe(
      "https://jerlia.test/og-image.jpg"
    );
  });

  it("escapes HTML and truncates long text", () => {
    expect(escapeHtml(`<b>&"'`)).toBe("&lt;b&gt;&amp;&quot;&#39;");
    expect(truncateText("a".repeat(200))).toHaveLength(160);
    expect(truncateText("  short \n text  ")).toBe("short text");
  });
});

describe("server-rendered link previews", () => {
  beforeAll(async () => {
    await resetAndSeedTestDb();
    const mod = await import("../app");
    app = mod.createApp();
  });

  afterEach(() => {
    setSiteUrl(previousSiteUrl);
    if (previousIndexable === undefined) delete process.env.SITE_INDEXABLE;
    else process.env.SITE_INDEXABLE = previousIndexable;
    if (previousFrontendUrl === undefined) delete process.env.FRONTEND_URL;
    else process.env.FRONTEND_URL = previousFrontendUrl;
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("serves the home page with title, description and absolute og tags", async () => {
    setSiteUrl(TEST_SITE_URL);
    const res = await request(app).get("/").expect(200);
    expect(res.headers["content-type"]).toMatch(/text\/html/);
    expect(res.text).toContain("<title>Jerlia | Rings Made to Order</title>");
    expect(res.text).toMatch(/<meta name="description" content="[^"]+"/);
    expect(metaContent(res.text, "og:title")).toBe("Jerlia | Rings Made to Order");
    expect(metaContent(res.text, "og:description")).toMatch(/Duties shown at checkout/);
    expect(metaContent(res.text, "og:url")).toBe(`${TEST_SITE_URL}/`);
    expect(metaContent(res.text, "og:image")).toBe(`${TEST_SITE_URL}/og-image.jpg`);
  });

  it("uses the ring name, description and URL for ring pages", async () => {
    setSiteUrl(TEST_SITE_URL);
    const res = await request(app).get("/rings/alpha-diamond-solitaire").expect(200);
    expect(res.text).toContain("<title>Alpha Diamond Solitaire | Jerlia</title>");
    expect(metaContent(res.text, "og:title")).toBe("Alpha Diamond Solitaire | Jerlia");
    expect(metaContent(res.text, "og:description")).toBe("A bright diamond solitaire ring.");
    expect(metaContent(res.text, "og:url")).toBe(`${TEST_SITE_URL}/rings/alpha-diamond-solitaire`);
    // The seeded ring only has SVG placeholders, so the site image is used.
    expect(metaContent(res.text, "og:image")).toBe(`${TEST_SITE_URL}/og-image.jpg`);
  });

  it("uses the first photo's 1200w JPEG variant when the ring has a real photo", async () => {
    setSiteUrl(TEST_SITE_URL);
    const product = await prisma.product.findUniqueOrThrow({ where: { slug: "alpha-diamond-solitaire" } });
    await prisma.productImage.updateMany({
      where: { productId: product.id, sortOrder: 1 },
      data: { url: "/uploads/alpha-photo.webp" },
    });

    const res = await request(app).get("/rings/alpha-diamond-solitaire").expect(200);
    expect(metaContent(res.text, "og:image")).toBe(`${TEST_SITE_URL}/uploads/alpha-photo-1200w.jpg`);
  });

  it("adds a canonical link and is noindex unless SITE_INDEXABLE=true", async () => {
    setSiteUrl(TEST_SITE_URL);
    const noindex = '<meta name="robots" content="noindex, nofollow" />';
    for (const path of ["/", "/rings/alpha-diamond-solitaire"]) {
      delete process.env.SITE_INDEXABLE;
      const hidden = await request(app).get(path).expect(200);
      expect(hidden.text).toContain(noindex);
      expect(hidden.text).toContain(`<link rel="canonical" href="${TEST_SITE_URL}${path}" />`);

      process.env.SITE_INDEXABLE = "true";
      const indexable = await request(app).get(path).expect(200);
      expect(indexable.text).not.toContain("noindex");
    }
  });

  it("answers 404 and noindex for an inactive ring without leaking its name", async () => {
    setSiteUrl(TEST_SITE_URL);
    process.env.SITE_INDEXABLE = "true";
    const ring = await prisma.product.update({
      where: { slug: "alpha-diamond-solitaire" },
      data: { isActive: false },
    });
    try {
      const res = await request(app).get(`/rings/${ring.slug}`).expect(404);
      expect(res.text).toContain("noindex");
      expect(res.text).not.toContain(ring.name);
    } finally {
      await prisma.product.update({ where: { id: ring.id }, data: { isActive: true } });
    }
  });

  it("answers 404 with the site preview for unknown ring slugs", async () => {
    setSiteUrl(TEST_SITE_URL);
    const res = await request(app).get("/rings/does-not-exist").expect(404);
    expect(res.text).toContain("<title>Jerlia | Rings Made to Order</title>");
    expect(metaContent(res.text, "og:url")).toBe(`${TEST_SITE_URL}/rings/does-not-exist`);
    expect(metaContent(res.text, "og:image")).toBe(`${TEST_SITE_URL}/og-image.jpg`);
  });

  it("escapes product text in the HTML", async () => {
    setSiteUrl(TEST_SITE_URL);
    await prisma.product.update({
      where: { slug: "gamma-ruby-band" },
      data: { name: `Ring <script>alert("x")</script>` },
    });
    const res = await request(app).get("/rings/gamma-ruby-band").expect(200);
    expect(res.text).not.toContain("<script>");
    expect(res.text).toContain("&lt;script&gt;");
  });

  it("falls back to FRONTEND_URL when SITE_URL is unset", async () => {
    setSiteUrl(undefined);
    process.env.FRONTEND_URL = "https://jerlia-frontend.test";
    const res = await request(app).get("/").expect(200);
    expect(metaContent(res.text, "og:url")).toBe("https://jerlia-frontend.test/");
  });
});
