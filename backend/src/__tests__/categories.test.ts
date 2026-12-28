import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { disconnectTestDb, prisma, resetAndSeedTestDb } from "./helpers";
import { resetLoginRateLimit } from "../lib/loginRateLimit";
import { resetOrderRateLimit } from "../lib/orderRateLimit";
import {
  clearTestPaymentEnv,
  installMockRazorpayFetch,
  setTestPaymentEnv,
} from "./razorpayTestUtils";

let app: import("express").Express;
let cookie: string;
let csrf: string;
let count = 0;
type Listed = { category: { slug: string }; categorySlug: string };
type Created = { variants: { id: number }[] };

const EMAIL = "admin@example.com";
const PASSWORD = "TestAdminPass123!";

const create = (categorySlug: string, style: string, sizes: string[], extra: object = {}) => {
  count += 1;
  return request(app)
    .post("/api/admin/products")
    .set("Cookie", cookie)
    .set("X-CSRF-Token", csrf)
    .send({
      categorySlug,
      name: `Piece ${count}`,
      slug: `piece-${count}`,
      description: "A test piece.",
      basePriceDollars: "500.00",
      metal: "YELLOW_GOLD",
      purity: "14K",
      stone: "NONE",
      style,
      weightGrams: "2.00",
      images: [],
      variants: sizes.map((ringSize) => ({
        ringSize,
        stock: 5,
        sku: `CAT-${count}-${ringSize.replace("_", "-").replace(".", "-")}`,
        priceAdjustmentDollars: "",
      })),
      ...extra,
    });
};
const order = (items: object[]) =>
  request(app)
    .post("/api/orders")
    .send({
      idempotencyKey: `idem_category_${Math.random()}_123456`,
      paymentMethod: "RAZORPAY",
      customer: { name: "Jane Buyer", email: "jane@example.com", phone: "5555550111" },
      shippingAddress: {
        line1: "123 Main St",
        city: "New York",
        state: "NY",
        postalCode: "10001",
        country: "United States",
      },
      items,
    });

describe("Product categories", () => {
  beforeAll(async () => {
    setTestPaymentEnv();
    installMockRazorpayFetch();
    await resetAndSeedTestDb();
    app = (await import("../app")).createApp();
  });

  beforeEach(async () => {
    resetLoginRateLimit();
    resetOrderRateLimit();
    await resetAndSeedTestDb();
    await prisma.adminUser.create({
      data: { email: EMAIL, passwordHash: bcrypt.hashSync(PASSWORD, 4) },
    });
    const res = await request(app)
      .post("/api/admin/auth/login")
      .send({ email: EMAIL, password: PASSWORD })
      .expect(200);
    cookie = String(res.headers["set-cookie"][0]).split(";")[0];
    csrf = res.body.csrfToken;
  });

  afterAll(async () => {
    clearTestPaymentEnv();
    vi.unstubAllGlobals();
    await disconnectTestDb();
  });

  it("keeps each product in its own list and search", async () => {
    await create("wedding-rings", "BAND", ["6", "7"]).expect(201);
    await create("necklaces", "PENDANT", ["16", "18"]).expect(201);
    await create("earrings", "STUD", ["ONE_SIZE"]).expect(201);
    const rings = await request(app).get("/api/products?category=rings").expect(200);
    expect(rings.body.items.every((p: Listed) => p.category.slug === "rings")).toBe(true);
    for (const slug of ["wedding-rings", "necklaces", "earrings"]) {
      const { body } = await request(app).get(`/api/products?category=${slug}`).expect(200);
      expect(body.items.map((p: Listed) => p.category.slug)).toEqual([slug]);
    }
    await request(app).get("/api/products?category=watches").expect(400);
  });

  it("refuses styles, sizes and settings that do not fit the category", async () => {
    await create("necklaces", "SOLITAIRE", ["18"]).expect(400);
    await create("necklaces", "PENDANT", ["7"]).expect(400);
    await create("earrings", "STUD", ["6"]).expect(400);
    await create("earrings", "STUD", ["ONE_SIZE", "18"]).expect(400);
    await create("rings", "SOLITAIRE", ["18.55"]).expect(400);
    await create("wedding-rings", "BAND", ["6"], {
      isSetting: true,
      settingShapes: ["ROUND"],
    }).expect(400);
    await create("watches", "BAND", ["6"]).expect(400);
  });

  it("charges a mixed bag correctly, lowers stock and words every size", async () => {
    const wedding = (await create("wedding-rings", "BAND", ["7"]).expect(201)).body.product;
    const necklace = (await create("necklaces", "PENDANT", ["18"]).expect(201)).body.product;
    const earrings = (await create("earrings", "HOOP", ["ONE_SIZE"]).expect(201)).body.product;
    const ring = await prisma.productVariant.findUniqueOrThrow({ where: { sku: "TEST-ALPHA-6" } });
    const res = await order([
      { variantId: ring.id, quantity: 1 },
      { variantId: wedding.variants[0].id, quantity: 1 },
      { variantId: necklace.variants[0].id, quantity: 2 },
      { variantId: earrings.variants[0].id, quantity: 1 },
    ]).expect(201);
    expect(res.body.order.subtotalCents).toBe(100000 + 50000 + 100000 + 50000);
    const texts = res.body.order.items.map((item: { sizeText: string | null }) => item.sizeText);
    expect(texts).toEqual(
      expect.arrayContaining(["Ring size 6", "Ring size 7", "Chain length 18 in", null])
    );
    const left = await prisma.productVariant.findUniqueOrThrow({
      where: { id: necklace.variants[0].id },
    });
    expect(left.stock).toBe(3);

    // Its wording is fixed, and a sold product stays in its category.
    await prisma.category.update({ where: { slug: "necklaces" }, data: { sizeType: "NONE" } });
    const saved = await prisma.orderItem.findFirstOrThrow({ where: { productId: necklace.id } });
    expect(saved.sizeType).toBe("CHAIN_LENGTH");
    await request(app)
      .patch(`/api/admin/products/${necklace.id}`)
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrf)
      .send({ categorySlug: "rings", style: "BAND" })
      .expect(409);
  });

  it("only rings can be ordered with the size to confirm or engraved", async () => {
    const necklace = (await create("necklaces", "CHAIN", ["18"]).expect(201)).body.product;
    const earrings = (await create("earrings", "DROP", ["ONE_SIZE"]).expect(201)).body.product;
    const wedding = (await create("wedding-rings", "BAND", ["7"]).expect(201)).body.product;
    const line = (p: Created, extra: object = {}) => [
      { variantId: p.variants[0].id, quantity: 1, ...extra },
    ];
    await order([{ quantity: 1 }]).expect(400);
    await order(line(necklace, { sizeToConfirm: true })).expect(400);
    await order(line(earrings, { sizeToConfirm: true })).expect(400);
    await order(line(necklace, { engravingText: "Hi" })).expect(400);
    await order(line(earrings)).expect(201);
    await order(line(wedding, { sizeToConfirm: true })).expect(201);
  });

  it("lists only categories with products in the sitemap and finds them in search", async () => {
    expect((await request(app).get("/sitemap.xml")).text).not.toContain("/necklaces");
    await create("necklaces", "PENDANT", ["18"]).expect(201);
    const map = (await request(app).get("/sitemap.xml")).text;
    expect(map).toContain("/necklaces</loc>");
    expect(map).toMatch(/\/necklaces\/piece-\d+<\/loc>/);
    expect(map).not.toContain("/earrings");

    const found = await request(app).get("/api/products/suggest?q=pendant").expect(200);
    expect(found.body.rings.map((p: Listed) => p.categorySlug)).toEqual(["necklaces"]);
    expect(found.body.terms.map((term: { value: string }) => term.value)).toContain("PENDANT");
    // "ring" never brings up a necklace.
    const rings = await request(app).get("/api/products/suggest?q=ring").expect(200);
    expect(rings.body.rings.some((p: Listed) => p.categorySlug === "necklaces")).toBe(false);
  });

  it("saves optional ring details, and leaves unknown ones empty", async () => {
    const known = await create("rings", "THREE_STONE", ["6"], {
      weightGrams: "",
      sideStones: "Two pear diamonds",
      bandWidthMm: "1.8",
    }).expect(201);
    const { slug, id } = known.body.product;
    const page = (await request(app).get(`/api/products/${slug}`).expect(200)).body.product;
    expect(page.sideStones).toBe("Two pear diamonds");
    expect(Number(page.bandWidthMm)).toBe(1.8);
    expect(page.weightGrams).toBeNull();
    expect(page.settingHeightMm).toBeNull();
    await create("rings", "BEZEL", ["6"], { bandWidthMm: "-2" }).expect(400);
    await create("rings", "BEZEL", ["6"], { settingHeightMm: "wide" }).expect(400);
    const cleared = await request(app)
      .patch(`/api/admin/products/${id}`)
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrf)
      .send({ sideStones: "", bandWidthMm: "" })
      .expect(200);
    expect(cleared.body.product.sideStones).toBeNull();
    expect(cleared.body.product.bandWidthMm).toBeNull();
  });

  it("pairs a ring with wedding rings in its metal", async () => {
    const same = (await create("wedding-rings", "BAND", ["7"]).expect(201)).body.product;
    const other = (await create("wedding-rings", "BAND", ["7"], { metal: "ROSE_GOLD" }).expect(201))
      .body.product;
    const page = await request(app).get("/api/products/alpha-diamond-solitaire").expect(200);
    const paired = page.body.product.pairsWith.map((p: { slug: string }) => p.slug);
    expect(paired).toContain(same.slug);
    expect(paired).not.toContain(other.slug);
  });
});
