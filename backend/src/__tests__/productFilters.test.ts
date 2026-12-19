import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { disconnectTestDb, prisma, resetAndSeedTestDb } from "./helpers";

let app: import("express").Express;

async function seedFilterFixtures() {
  const rings = await prisma.category.findUniqueOrThrow({ where: { slug: "rings" } });
  const base = {
    categoryId: rings.id,
    isActive: true,
    weightGrams: "3.00",
    purity: "18K",
    stone: "DIAMOND" as const,
    description: "Filter fixture ring.",
    dispatchDays: 3,
  };

  await prisma.product.create({
    data: {
      ...base,
      name: "Epsilon Halo",
      slug: "epsilon-halo",
      basePrice: 175000,
      metal: "WHITE_GOLD",
      shape: "RADIANT",
      style: "HALO",
      createdAt: new Date("2026-05-01T00:00:00Z"),
      optionGroups: {
        create: [
          {
            kind: "METAL_COLOUR",
            label: "Metal colour",
            sortOrder: 1,
            options: {
              create: [
                { value: "YELLOW_GOLD", label: "Yellow gold", priceAdjustment: 0, enabled: true, sortOrder: 1 },
                { value: "WHITE_GOLD", label: "White gold", priceAdjustment: 20000, enabled: true, sortOrder: 2 },
                { value: "ROSE_GOLD", label: "Rose gold", priceAdjustment: 25000, enabled: false, sortOrder: 3 },
              ],
            },
          },
          {
            kind: "CARAT",
            label: "Carat",
            sortOrder: 2,
            options: {
              create: [
                { value: "1ct", label: "1ct", priceAdjustment: 0, enabled: true, sortOrder: 1 },
                { value: "2ct", label: "2ct", priceAdjustment: 120000, enabled: true, sortOrder: 2 },
                { value: "3ct", label: "3ct", priceAdjustment: 220000, enabled: false, sortOrder: 3 },
              ],
            },
          },
        ],
      },
    },
  });

  await prisma.product.create({
    data: {
      ...base,
      name: "Eta Cushion",
      slug: "eta-cushion",
      basePrice: 300000,
      metal: "ROSE_GOLD",
      shape: "CUSHION",
      style: "SOLITAIRE",
      madeToOrder: true,
      createdAt: new Date("2026-06-01T00:00:00Z"),
      optionGroups: {
        create: [
          {
            kind: "CARAT",
            label: "Carat",
            sortOrder: 1,
            options: {
              create: [
                { value: "1ct", label: "1ct", priceAdjustment: 0, enabled: false, sortOrder: 1 },
                { value: "2ct", label: "2ct", priceAdjustment: 90000, enabled: true, sortOrder: 2 },
              ],
            },
          },
        ],
      },
    },
  });
}

describe("Metal and carat filtering", () => {
  beforeAll(async () => {
    await resetAndSeedTestDb();
    const mod = await import("../app");
    app = mod.createApp();
  });

  beforeEach(async () => {
    await resetAndSeedTestDb();
    await seedFilterFixtures();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("matches Product.metal or an enabled METAL_COLOUR option", async () => {
    const white = await request(app).get("/api/products?metal=WHITE_GOLD").expect(200);
    expect(white.body.total).toBe(2);
    expect(white.body.items.map((p: { slug: string }) => p.slug).sort()).toEqual([
      "beta-emerald-halo",
      "epsilon-halo",
    ]);

    // Alpha matches by primary metal; Epsilon matches through its enabled option.
    const yellow = await request(app).get("/api/products?metal=YELLOW_GOLD").expect(200);
    expect(yellow.body.total).toBe(2);
    expect(yellow.body.items.map((p: { slug: string }) => p.slug).sort()).toEqual([
      "alpha-diamond-solitaire",
      "epsilon-halo",
    ]);

    // Epsilon's disabled rose gold option is ignored; Gamma and Eta match by primary metal.
    const rose = await request(app).get("/api/products?metal=ROSE_GOLD").expect(200);
    expect(rose.body.total).toBe(2);
    expect(rose.body.items.map((p: { slug: string }) => p.slug).sort()).toEqual([
      "eta-cushion",
      "gamma-ruby-band",
    ]);
  });

  it("matches only enabled CARAT options and combines with metal filters", async () => {
    const twoCarat = await request(app).get("/api/products?carat=2ct").expect(200);
    expect(twoCarat.body.total).toBe(2);
    expect(twoCarat.body.items.map((p: { slug: string }) => p.slug).sort()).toEqual([
      "epsilon-halo",
      "eta-cushion",
    ]);

    const oneCarat = await request(app).get("/api/products?carat=1ct").expect(200);
    expect(oneCarat.body.total).toBe(1);
    expect(oneCarat.body.items[0].slug).toBe("epsilon-halo");

    // Epsilon's 3ct option is disabled, so nothing matches.
    const threeCarat = await request(app).get("/api/products?carat=3ct").expect(200);
    expect(threeCarat.body.total).toBe(0);
    expect(threeCarat.body.items).toEqual([]);

    const combined = await request(app)
      .get("/api/products?metal=YELLOW_GOLD&carat=2ct")
      .expect(200);
    expect(combined.body.total).toBe(1);
    expect(combined.body.items[0].slug).toBe("epsilon-halo");

    const none = await request(app)
      .get("/api/products?metal=ROSE_GOLD&carat=1ct")
      .expect(200);
    expect(none.body.total).toBe(0);

    await request(app).get("/api/products?carat=").expect(200);
    const tooLong = await request(app)
      .get(`/api/products?carat=${"x".repeat(61)}`)
      .expect(400);
    expect(tooLong.body.error).toBe("Invalid request");
  });

  it("filters made-to-order and ready-to-ship rings", async () => {
    const made = await request(app).get("/api/products?madeToOrder=true").expect(200);
    expect(made.body.total).toBe(1);
    expect(made.body.items[0].slug).toBe("eta-cushion");

    const ready = await request(app).get("/api/products?madeToOrder=false").expect(200);
    expect(ready.body.total).toBe(4);
    expect(ready.body.items.some((p: { slug: string }) => p.slug === "eta-cushion")).toBe(false);

    await request(app).get("/api/products?madeToOrder=maybe").expect(400);
  });

  it("serves header menu counts that match the product filter rules", async () => {
    const home = await request(app).get("/api/home").expect(200);
    const menu = home.body.menu;
    expect(menu).toMatchObject({
      all: 5,
      newArrivals: 5,
      madeToOrder: 1,
      readyToShip: 4,
    });
    // Metal counts use the primary-metal OR enabled METAL_COLOUR rule.
    expect(menu.metals).toEqual([
      { value: "YELLOW_GOLD", count: 2, href: "/rings?metal=YELLOW_GOLD" },
      { value: "WHITE_GOLD", count: 2, href: "/rings?metal=WHITE_GOLD" },
      { value: "ROSE_GOLD", count: 2, href: "/rings?metal=ROSE_GOLD" },
    ]);
    expect(menu.styles).toEqual([
      { value: "SOLITAIRE", count: 2, href: "/rings?style=SOLITAIRE" },
      { value: "HALO", count: 2, href: "/rings?style=HALO" },
      { value: "BAND", count: 1, href: "/rings?style=BAND" },
    ]);

    for (const item of menu.metals as { value: string; count: number }[]) {
      const res = await request(app).get(`/api/products?metal=${item.value}`).expect(200);
      expect(res.body.total).toBe(item.count);
    }
    for (const item of menu.styles as { value: string; count: number }[]) {
      const res = await request(app).get(`/api/products?style=${item.value}`).expect(200);
      expect(res.body.total).toBe(item.count);
    }
    expect(
      (await request(app).get("/api/products?madeToOrder=true").expect(200)).body.total
    ).toBe(menu.madeToOrder);
    expect(
      (await request(app).get("/api/products?madeToOrder=false").expect(200)).body.total
    ).toBe(menu.readyToShip);
  });

  it("returns shapes with active ring counts that match the product filters", async () => {
    const res = await request(app).get("/api/shapes").expect(200);
    expect(res.body.shapes).toEqual([
      { value: "ROUND", count: 1, href: "/rings?shape=ROUND" },
      { value: "PEAR", count: 1, href: "/rings?shape=PEAR" },
      { value: "RADIANT", count: 1, href: "/rings?shape=RADIANT" },
      { value: "MARQUISE", count: 1, href: "/rings?shape=MARQUISE" },
      { value: "CUSHION", count: 1, href: "/rings?shape=CUSHION" },
    ]);

    // Inactive Delta's OVAL shape is never listed or counted.
    expect(res.body.shapes.some((s: { value: string }) => s.value === "OVAL")).toBe(false);
    for (const shape of res.body.shapes as { value: string; count: number }[]) {
      const products = await request(app).get(`/api/products?shape=${shape.value}`).expect(200);
      expect(products.body.total).toBe(shape.count);
    }
  });

  it("serves matching shapes and price counts on the home payload", async () => {
    const [home, shapes] = await Promise.all([
      request(app).get("/api/home").expect(200),
      request(app).get("/api/shapes").expect(200),
    ]);
    expect(home.body.shapes).toEqual(shapes.body.shapes);
    expect(home.body.budgetTiles.map((t: { id: string; count: number }) => ({
      id: t.id,
      count: t.count,
    }))).toEqual([
      { id: "under-1500", count: 2 },
      { id: "1500-2500", count: 2 },
      { id: "2500-plus", count: 1 },
    ]);

    const under = await request(app).get("/api/products?maxPrice=149999").expect(200);
    expect(under.body.total).toBe(2);
    const middle = await request(app)
      .get("/api/products?minPrice=150000&maxPrice=249999")
      .expect(200);
    expect(middle.body.total).toBe(2);
    const above = await request(app).get("/api/products?minPrice=250000").expect(200);
    expect(above.body.total).toBe(1);
  });
});
