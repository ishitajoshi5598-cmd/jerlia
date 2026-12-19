import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { disconnectTestDb, prisma, resetAndSeedTestDb } from "./helpers";
import { resetLoginRateLimit } from "../lib/loginRateLimit";
import {
  buildBuilderHref,
  resolveBudgetTiles,
  resolveBuilderShapes,
  resolveShapeCounts,
  validateEngravingInput,
  type BudgetTile,
} from "../lib/homeSections";
import { ENGRAVING_MAX_LENGTH, isValidEngravingText } from "../lib/productOptions";
import { DEFAULT_GIFT_GUIDE_IMAGE_URL } from "../lib/homeSettings";

let app: import("express").Express;

const ADMIN_EMAIL = "admin@example.com";
const ADMIN_PASSWORD = "TestAdminPass123!";
const ADMIN_PASSWORD_HASH = bcrypt.hashSync(ADMIN_PASSWORD, 4);

function cookieHeaderFrom(res: request.Response): string {
  const setCookie = res.headers["set-cookie"];
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [String(setCookie)] : [];
  const raw = list.find((c) => c.startsWith("jerlia_admin_session="));
  if (!raw) throw new Error("Expected admin session cookie");
  return raw.split(";")[0];
}

async function loginAsAdmin() {
  const res = await request(app).post("/api/admin/auth/login").send({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  });
  expect(res.status).toBe(200);
  return { cookie: cookieHeaderFrom(res), csrfToken: res.body.csrfToken as string };
}

describe("Home builder, budget, engraving and gift guide helpers", () => {
  it("uses exclusive upper bounds, inclusive lower bounds and hides empty budget tiles", () => {
    const tiles: BudgetTile[] = [
      { id: "under-1500", label: "Under $1,500", minPriceCents: null, maxPriceCents: 150000 },
      { id: "1500-2500", label: "$1,500 – $2,500", minPriceCents: 150000, maxPriceCents: 250000 },
      { id: "2500-plus", label: "$2,500 & above", minPriceCents: 250000, maxPriceCents: null },
    ];
    const resolved = resolveBudgetTiles(tiles, [12900, 149999, 150000, 249999, 250000]);
    expect(resolved.map((tile) => ({ label: tile.label, count: tile.count, href: tile.href }))).toEqual([
      { label: "Under $1,500", count: 2, href: "/rings?maxPrice=1499.99" },
      { label: "$1,500 – $2,500", count: 2, href: "/rings?minPrice=1500&maxPrice=2499.99" },
      { label: "$2,500 & above", count: 1, href: "/rings?minPrice=2500" },
    ]);

    const hidden = resolveBudgetTiles(tiles, [12900, 150000]);
    expect(hidden.map((tile) => tile.id)).toEqual(["under-1500", "1500-2500"]);
    expect(resolveBudgetTiles(tiles, [])).toEqual([]);
  });

  it("resolves only active shapes in canonical order", () => {
    expect(resolveBuilderShapes([null, "MARQUISE", "ROUND", "UNKNOWN", "PEAR", "ROUND"])).toEqual([
      "ROUND",
      "PEAR",
      "MARQUISE",
    ]);
    expect(resolveBuilderShapes([null])).toEqual([]);

    expect(
      resolveShapeCounts([null, "MARQUISE", "ROUND", "UNKNOWN", "PEAR", "ROUND"])
    ).toEqual([
      { value: "ROUND", count: 2, href: "/rings?shape=ROUND" },
      { value: "PEAR", count: 1, href: "/rings?shape=PEAR" },
      { value: "MARQUISE", count: 1, href: "/rings?shape=MARQUISE" },
    ]);
    expect(resolveShapeCounts([null])).toEqual([]);
  });

  it("builds ring listing URLs with shape, metal and carat carried through", () => {
    expect(buildBuilderHref("ROUND", "YELLOW_GOLD", "1.5ct")).toBe(
      "/rings?shape=ROUND&metal=YELLOW_GOLD&carat=1.5ct"
    );
    expect(buildBuilderHref("OVAL", "ROSE_GOLD", "")).toBe("/rings?shape=OVAL&metal=ROSE_GOLD");
  });

  it("reuses the ring page engraving rules for live validation and length limits", () => {
    expect(ENGRAVING_MAX_LENGTH).toBe(20);
    expect(isValidEngravingText("J & A 2027")).toBe(true);
    expect(isValidEngravingText("Mum's 50th! (2027)")).toBe(true);
    expect(isValidEngravingText("J < A")).toBe(false);
    expect(isValidEngravingText("x".repeat(21))).toBe(false);

    expect(validateEngravingInput("   ")).toEqual({
      normalized: null,
      valid: true,
      remaining: 20,
      error: null,
    });
    expect(validateEngravingInput("  J & A 2027  ")).toMatchObject({
      normalized: "J & A 2027",
      valid: true,
      error: null,
    });
    expect(validateEngravingInput("A < B")).toMatchObject({
      normalized: null,
      valid: false,
    });
    expect(validateEngravingInput("x".repeat(21))).toMatchObject({
      normalized: null,
      valid: false,
    });
  });
});

describe("Home page sections API", () => {
  beforeAll(async () => {
    await resetAndSeedTestDb();
    const mod = await import("../app");
    app = mod.createApp();
  });

  beforeEach(async () => {
    resetLoginRateLimit();
    await resetAndSeedTestDb();
    await prisma.adminUser.create({
      data: { email: ADMIN_EMAIL, passwordHash: ADMIN_PASSWORD_HASH },
    });
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("serves computed budget tiles with hidden zero-count tiles and active builder shapes", async () => {
    const res = await request(app).get("/api/home").expect(200);
    expect(res.body.budgetTiles).toEqual([
      {
        id: "under-1500",
        label: "Under $1,500",
        minPriceCents: null,
        maxPriceCents: 150000,
        count: 2,
        href: "/rings?maxPrice=1499.99",
      },
      {
        id: "1500-2500",
        label: "$1,500 – $2,500",
        minPriceCents: 150000,
        maxPriceCents: 250000,
        count: 1,
        href: "/rings?minPrice=1500&maxPrice=2499.99",
      },
    ]);
    expect(res.body.builderShapes).toEqual(["ROUND", "PEAR", "MARQUISE"]);
    expect(res.body.shapes).toEqual([
      { value: "ROUND", count: 1, href: "/rings?shape=ROUND" },
      { value: "PEAR", count: 1, href: "/rings?shape=PEAR" },
      { value: "MARQUISE", count: 1, href: "/rings?shape=MARQUISE" },
    ]);
    expect(res.body.settings.giftGuideLinks).toHaveLength(3);
    expect(res.body.settings.giftGuideLinks.map((link: { title: string }) => link.title)).toEqual([
      "The proposal",
      "An anniversary",
      "Just because",
    ]);
    expect(res.body.settings.giftGuideImageUrl).toBe(DEFAULT_GIFT_GUIDE_IMAGE_URL);
    expect(res.body.settings.createRingHeading).toBe("Three choices. One ring that's yours.");
    expect(res.body.settings.engravingHeading).toBe("A few words, kept close.");
  });

  it("resolves shape products and ready-to-ship tabs for the silhouette section", async () => {
    const res = await request(app).get("/api/home").expect(200);

    expect(Object.keys(res.body.shapeProducts).sort()).toEqual(
      res.body.shapes.map((shape: { value: string }) => shape.value).sort()
    );
    for (const shape of res.body.shapes) {
      const product = res.body.shapeProducts[shape.value];
      expect(product).toBeTruthy();
      expect(product.shape).toBe(shape.value);
    }

    const readyTab = res.body.productTabs.find(
      (tab: { label: string }) => tab.label === "Ready to ship"
    );
    expect(readyTab).toBeTruthy();
    expect(readyTab.products.length).toBeGreaterThan(0);
    expect(
      readyTab.products.every(
        (product: { madeToOrder: boolean }) => product.madeToOrder === false
      )
    ).toBe(true);
  });

  it("lets an admin edit budget tiles and gift guide content with validation", async () => {
    const { cookie, csrfToken } = await loginAsAdmin();
    const patch = (body: Record<string, unknown>) =>
      request(app)
        .patch("/api/admin/home")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send(body);

    const tile = { id: "under-1500", label: "Under $1,500", minPriceCents: null, maxPriceCents: 150000 };
    const second = { id: "1500-2500", label: "$1,500 – $2,500", minPriceCents: 150000, maxPriceCents: 250000 };
    const third = { id: "2500-plus", label: "$2,500 & above", minPriceCents: 250000, maxPriceCents: null };

    await patch({ budgetTiles: [tile, second] }).expect(400);
    await patch({ budgetTiles: [tile, { ...second, id: tile.id }, third] }).expect(400);
    await patch({ budgetTiles: [tile, { ...second, minPriceCents: 250000, maxPriceCents: 150000 }, third] }).expect(400);
    await patch({ budgetTiles: [tile, { ...second, minPriceCents: null, maxPriceCents: null }, third] }).expect(400);
    await patch({ budgetTiles: [tile, { ...second, minPriceCents: -1 }, third] }).expect(400);
    await patch({ budgetTiles: [tile, { ...second, maxPriceCents: 150000 }, third] }).expect(400);

    const updated = await patch({
      budgetTiles: [
        { ...tile, label: "  Under $1,500  " },
        { ...second, label: "$1,500 – $2,500" },
        third,
      ],
      createRingLabel: "BUILD YOUR RING",
      createRingHeading: "A ring shaped around your choices.",
      createRingCtaLabel: "VIEW MATCHES",
      engravingLabel: "PERSONAL ENGRAVING",
      engravingHeading: "A few words, kept close.",
      engravingLine: "Chosen by you, finished by hand.",
      engravingCtaLabel: "SHOP ENGRAVING",
      giftGuideLabel: "THE GIFT EDIT",
      giftGuideHeading: "For the moments that matter",
      giftGuideImageUrl: "/uploads/style-halo.jpg",
      giftGuideLinks: [
        { id: "proposal", title: "The proposal", text: "For a question worth keeping.", url: "/rings?shape=ROUND" },
        { id: "anniversary", title: "An anniversary", text: "For the years together.", url: "/rings?style=HALO" },
        { id: "just-because", title: "Just because", text: "For an ordinary Tuesday.", url: "https://example.com/gift" },
      ],
    }).expect(200);

    expect(updated.body.settings.budgetTiles[0].label).toBe("Under $1,500");
    expect(updated.body.settings.createRingLabel).toBe("BUILD YOUR RING");
    expect(updated.body.settings.giftGuideLinks[2].url).toBe("https://example.com/gift");

    const publicRes = await request(app).get("/api/home").expect(200);
    expect(publicRes.body.settings.giftGuideImageUrl).toBe("/uploads/style-halo.jpg");
    expect(publicRes.body.settings.engravingCtaLabel).toBe("SHOP ENGRAVING");
    expect(publicRes.body.budgetTiles.map((tile: { id: string; count: number }) => ({
      id: tile.id,
      count: tile.count,
    }))).toEqual([
      { id: "under-1500", count: 2 },
      { id: "1500-2500", count: 1 },
    ]);

    // Invalid media and link values are rejected.
    await patch({ giftGuideImageUrl: "https://example.com/image.jpg" }).expect(400);
    await patch({ giftGuideImageUrl: "/uploads/../secret.jpg" }).expect(400);
    await patch({
      giftGuideLinks: [
        { id: "a", title: "A", text: "Line", url: "javascript:alert(1)" },
        { id: "b", title: "B", text: "Line", url: "/rings" },
        { id: "c", title: "C", text: "Line", url: "/rings" },
      ],
    }).expect(400);
    await patch({ giftGuideLinks: [{ id: "a", title: "A", text: "Line", url: "/rings" }] }).expect(400);
  });

  it("persists the journey/promise and engraving section switches and validates them", async () => {
    const { cookie, csrfToken } = await loginAsAdmin();
    const patch = (body: Record<string, unknown>) =>
      request(app)
        .patch("/api/admin/home")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send(body);

    await patch({ journeyPromiseEnabled: "false" }).expect(400);
    await patch({ engravingEnabled: 0 }).expect(400);

    const off = await patch({ journeyPromiseEnabled: false, engravingEnabled: false }).expect(200);
    expect(off.body.settings.journeyPromiseEnabled).toBe(false);
    expect(off.body.settings.engravingEnabled).toBe(false);

    const publicOff = await request(app).get("/api/home").expect(200);
    expect(publicOff.body.settings.journeyPromiseEnabled).toBe(false);
    expect(publicOff.body.settings.engravingEnabled).toBe(false);

    const adminGet = await request(app)
      .get("/api/admin/home")
      .set("Cookie", cookie)
      .expect(200);
    expect(adminGet.body.settings.journeyPromiseEnabled).toBe(false);
    expect(adminGet.body.settings.engravingEnabled).toBe(false);

    const on = await patch({ journeyPromiseEnabled: true, engravingEnabled: true }).expect(200);
    expect(on.body.settings.journeyPromiseEnabled).toBe(true);
    expect(on.body.settings.engravingEnabled).toBe(true);
  });
});
