import { beforeAll, afterAll, describe, it, expect } from "vitest";
import request from "supertest";
import { resetAndSeedTestDb, disconnectTestDb, getDevDbUrl } from "./helpers";

let app: import("express").Express;

// Shape of the public product fields these tests read from JSON responses.
type ProductSummary = { slug: string; basePrice: number; isFeatured: boolean };

describe("Products API", () => {
  beforeAll(async () => {
    await resetAndSeedTestDb();
    const mod = await import("../app");
    app = mod.createApp();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("GET /api/products returns paginated active products", async () => {
    const res = await request(app).get("/api/products").expect(200);
    expect(res.body.total).toBe(3); // inactive excluded
    expect(res.body.page).toBe(1);
    expect(res.body.totalPages).toBe(1);
    expect(res.body.items).toHaveLength(3);
    // newest first (Gamma 2026-03)
    expect(res.body.items[0].slug).toBe("gamma-ruby-band");
    expect(res.body.items[0].basePrice).toBe(50000);
    expect(res.body.items[0]).toMatchObject({
      onHandImageUrl: null,
      badge: null,
      compareAtPrice: null,
      shape: "MARQUISE",
    });
    expect(res.body.items[0].images).toHaveLength(2);
    expect(res.body.items[0].variants).toHaveLength(5);
  });

  it("filters by metal, stone, style, category, and search", async () => {
    const metal = await request(app).get("/api/products?metal=YELLOW_GOLD").expect(200);
    expect(metal.body.total).toBe(1);
    expect(metal.body.items[0].slug).toBe("alpha-diamond-solitaire");

    const stone = await request(app).get("/api/products?stone=EMERALD").expect(200);
    expect(stone.body.total).toBe(1);
    expect(stone.body.items[0].slug).toBe("beta-emerald-halo");

    const style = await request(app).get("/api/products?style=BAND").expect(200);
    expect(style.body.total).toBe(1);
    expect(style.body.items[0].slug).toBe("gamma-ruby-band");

    const category = await request(app).get("/api/products?category=rings").expect(200);
    expect(category.body.total).toBe(3);

    const search = await request(app).get("/api/products?search=emerald").expect(200);
    expect(search.body.total).toBe(1);
    expect(search.body.items[0].slug).toBe("beta-emerald-halo");
  });

  it("searches by the start of any word, including stone, shape, style and metal", async () => {
    const slugs = async (search: string) => {
      const res = await request(app).get("/api/products").query({ search }).expect(200);
      return (res.body.items as ProductSummary[]).map((item) => item.slug);
    };
    expect(await slugs("dia")).toEqual(["alpha-diamond-solitaire"]);
    expect(await slugs("marq")).toEqual(["gamma-ruby-band"]);
    expect(await slugs("yellow gold ring")).toContain("alpha-diamond-solitaire");
    expect(await slugs("zzzz")).toEqual([]);
  });

  it("suggests terms and rings while typing, without inactive rings", async () => {
    const res = await request(app).get("/api/products/suggest?q=dia").expect(200);
    expect(res.body.terms).toEqual([
      { kind: "stone", value: "DIAMOND", label: "Diamond", count: 1 },
    ]);
    expect(res.body.total).toBe(1);
    expect(res.body.rings[0]).toMatchObject({ slug: "alpha-diamond-solitaire" });
    expect(Object.keys(res.body.rings[0]).sort()).toEqual(
      ["basePrice", "categorySlug", "id", "imageUrl", "isSetting", "name", "shape", "sizeType", "slug"]
    );

    // Delta is the only oval ring and is not on sale.
    const oval = await request(app).get("/api/products/suggest?q=oval").expect(200);
    expect(oval.body).toEqual({ terms: [], rings: [], total: 0 });

    await request(app).get("/api/products/suggest?q=").expect(400);
    await request(app).get(`/api/products/suggest?q=${"a".repeat(101)}`).expect(400);
  });

  it("filters by shape (active products only, optional and case-sensitive enum)", async () => {
    const pear = await request(app).get("/api/products?shape=PEAR").expect(200);
    expect(pear.body.total).toBe(1);
    expect(pear.body.items[0].slug).toBe("beta-emerald-halo");
    expect(pear.body.items[0].shape).toBe("PEAR");

    const round = await request(app).get("/api/products?shape=ROUND").expect(200);
    expect(round.body.total).toBe(1);
    expect(round.body.items[0].slug).toBe("alpha-diamond-solitaire");

    // Delta is OVAL but inactive, so it never matches.
    const oval = await request(app).get("/api/products?shape=OVAL").expect(200);
    expect(oval.body.total).toBe(0);
    expect(oval.body.items).toEqual([]);

    // An empty shape parameter is ignored, and shape combines with other filters.
    const blank = await request(app).get("/api/products?shape=").expect(200);
    expect(blank.body.total).toBe(3);
    const combined = await request(app).get("/api/products?shape=ROUND&stone=DIAMOND&style=SOLITAIRE").expect(200);
    expect(combined.body.total).toBe(1);
    expect(combined.body.items[0].slug).toBe("alpha-diamond-solitaire");
  });

  it("filters by minPrice/maxPrice (integer cents) and by in-stock size", async () => {
    const price = await request(app).get("/api/products?minPrice=60000&maxPrice=150000").expect(200);
    expect(price.body.total).toBe(1);
    expect(price.body.items[0].slug).toBe("alpha-diamond-solitaire");

    // size 7 is out of stock for Alpha but in stock for Beta/Gamma => Alpha excluded
    const size7 = await request(app).get("/api/products?size=7").expect(200);
    const slugs = size7.body.items.map((p: ProductSummary) => p.slug).sort();
    expect(slugs).toEqual(["beta-emerald-halo", "gamma-ruby-band"]);
  });

  it("supports sorting by price ascending and descending", async () => {
    const asc = await request(app).get("/api/products?sort=price_asc").expect(200);
    expect(asc.body.items.map((p: ProductSummary) => p.basePrice)).toEqual([50000, 100000, 200000]);

    const desc = await request(app).get("/api/products?sort=price_desc").expect(200);
    expect(desc.body.items.map((p: ProductSummary) => p.basePrice)).toEqual([200000, 100000, 50000]);
  });

  it("supports pagination and caps page size", async () => {
    const page1 = await request(app).get("/api/products?limit=2&page=1&sort=price_asc").expect(200);
    expect(page1.body.items).toHaveLength(2);
    expect(page1.body.total).toBe(3);
    expect(page1.body.page).toBe(1);
    expect(page1.body.totalPages).toBe(2);

    const page2 = await request(app).get("/api/products?limit=2&page=2&sort=price_asc").expect(200);
    expect(page2.body.items).toHaveLength(1);
    expect(page2.body.page).toBe(2);

    const tooBig = await request(app).get("/api/products?limit=999").expect(400);
    expect(tooBig.body.error).toBe("Invalid request");
  });

  it("returns 400 for invalid input", async () => {
    const badMetal = await request(app).get("/api/products?metal=WOOD").expect(400);
    expect(badMetal.body.error).toBe("Invalid request");

    const badShape = await request(app).get("/api/products?shape=HEART").expect(400);
    expect(badShape.body.error).toBe("Invalid request");

    const badPrice = await request(app).get("/api/products?minPrice=-1").expect(400);
    expect(badPrice.body.error).toBe("Invalid request");

    const badRange = await request(app).get("/api/products?minPrice=500&maxPrice=100").expect(400);
    expect(badRange.body.error).toBe("Invalid request");
  });

  it("GET /api/products/featured returns only active featured products", async () => {
    const res = await request(app).get("/api/products/featured").expect(200);
    expect(res.body.items).toHaveLength(2);
    const slugs = res.body.items.map((p: ProductSummary) => p.slug).sort();
    expect(slugs).toEqual(["alpha-diamond-solitaire", "beta-emerald-halo"]);
    expect(res.body.items.every((p: ProductSummary) => p.isFeatured === true)).toBe(true);
  });

  it("GET /api/products/:slug returns product detail with images, variants, and 4 related rings", async () => {
    const res = await request(app).get("/api/products/alpha-diamond-solitaire").expect(200);
    const product = res.body.product;
    expect(product.slug).toBe("alpha-diamond-solitaire");
    expect(product.shape).toBe("ROUND");
    expect(product.images).toHaveLength(2);
    expect(product.variants).toHaveLength(5);
    expect(product.variants[0]).toHaveProperty("sku");
    expect(Array.isArray(product.relatedRings)).toBe(true);
    // only 2 other active rings exist in test data
    expect(product.relatedRings).toHaveLength(2);
    expect(product.relatedRings.find((p: ProductSummary) => p.slug === "alpha-diamond-solitaire")).toBeUndefined();
  });

  it("GET /api/products/:slug returns 404 for unknown slug and does not expose inactive products", async () => {
    const missing = await request(app).get("/api/products/nope-nope").expect(404);
    expect(missing.body.error).toBe("Product not found");

    const inactive = await request(app).get("/api/products/delta-sapphire-vintage").expect(404);
    expect(inactive.body.error).toBe("Product not found");
  });

  it("does not modify the development database", async () => {
    // Sanity guard: tests run against jerlia_test; ensure dev DB still has seeded data.
    const devUrl = getDevDbUrl();
    const { PrismaClient } = await import("@prisma/client");
    const dev = new PrismaClient({ datasources: { db: { url: devUrl } } });
    const count = await dev.product.count();
    await dev.$disconnect();
    expect(count).toBeGreaterThanOrEqual(16);
  });
});
