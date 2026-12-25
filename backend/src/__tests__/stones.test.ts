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
let variantId: number;

const EMAIL = "admin@example.com";
const PASSWORD = "TestAdminPass123!";
const SLUG = "alpha-diamond-solitaire";
const LAB = { type: "LAB_DIAMOND", carat: "1.5ct", colour: "G-H", clarity: "VS" };
const STONE = { ...LAB, shape: "OVAL" };
const PRICES = [
  { ...LAB, priceCents: 90000 },
  { type: "MOISSANITE", carat: "1ct", priceCents: 20000 },
];

const save = (prices: unknown) =>
  request(app)
    .put("/api/admin/stones")
    .set("Cookie", cookie)
    .set("X-CSRF-Token", csrf)
    .send({ prices });
const quote = async (stone?: object) => {
  const res = await request(app)
    .post("/api/cart/quote")
    .send({ items: [{ variantId, stone }] });
  return res.status === 200 ? res.body.items[0] : res.status;
};
const order = (stone?: object, extra: object = {}) =>
  request(app)
    .post("/api/orders")
    .send({
      idempotencyKey: `idem_stone_${Math.random()}_123456`,
      paymentMethod: "RAZORPAY",
      customer: { name: "Jane Buyer", email: "jane@example.com", phone: "5555550111" },
      shippingAddress: {
        line1: "123 Main St",
        city: "New York",
        state: "NY",
        postalCode: "10001",
        country: "United States",
      },
      items: [{ variantId, quantity: 1, stone, ...extra }],
    });

describe("Settings and centre stones", () => {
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
    const ring = await prisma.product.update({
      where: { slug: SLUG },
      data: { isSetting: true, settingShapes: ["ROUND", "OVAL"] },
      include: { variants: true },
    });
    // Size 5 is $5 less than the $1,000.00 ring.
    variantId = ring.variants.find((variant) => variant.ringSize === "5")!.id;
  });

  afterAll(async () => {
    clearTestPaymentEnv();
    vi.unstubAllGlobals();
    await disconnectTestDb();
  });

  it("only lets a signed-in admin with a CSRF token change the price list", async () => {
    await request(app).put("/api/admin/stones").send({ prices: PRICES }).expect(401);
    await request(app)
      .put("/api/admin/stones")
      .set("Cookie", cookie)
      .send({ prices: PRICES })
      .expect(403);
    await save(PRICES).expect(200);
    const { body } = await request(app).get("/api/stones").expect(200);
    expect(body.prices).toHaveLength(2);
    // Saving again replaces the list, so a removed price is no longer sold.
    await save([PRICES[1]]).expect(200);
    expect((await request(app).get("/api/stones")).body.prices).toHaveLength(1);
  });

  it("refuses unknown grades, repeats and bad prices, and keeps the old list", async () => {
    await save(PRICES).expect(200);
    await save([{ ...LAB, colour: "Z", priceCents: 1 }]).expect(400);
    await save([{ ...LAB, colour: "", clarity: "", priceCents: 1 }]).expect(400);
    await save([
      { type: "MOISSANITE", carat: "1ct", colour: "G-H", clarity: "VS", priceCents: 1 },
    ]).expect(400);
    await save([PRICES[0], PRICES[0]]).expect(400);
    for (const priceCents of [0, -5, 10.5, "90000"])
      await save([{ ...LAB, priceCents }]).expect(400);
    expect(await prisma.stonePrice.count()).toBe(2);
  });

  it("prices the setting and the stone together in the bag", async () => {
    await save(PRICES).expect(200);
    const line = await quote(STONE);
    expect(line).toMatchObject({ available: true, unitPriceCents: 99500 + 90000 });
    expect(line.selectedOptions.at(-1)).toMatchObject({
      kind: "STONE",
      label: "1.5ct oval lab diamond, G-H colour, VS clarity",
      priceAdjustmentCents: 90000,
    });
  });

  it("stops a setting without a stone, a cut it does not take, and a stone not on sale", async () => {
    await save(PRICES).expect(200);
    expect(await quote()).toMatchObject({ available: false, reason: "invalid_options" });
    expect(await quote({ ...STONE, shape: "PEAR" })).toMatchObject({ available: false });
    expect(await quote({ ...STONE, carat: "2ct" })).toMatchObject({ available: false });
    expect(await quote({ ...STONE, shape: "TOI_ET_MOI" })).toBe(400);
    await prisma.product.update({ where: { slug: SLUG }, data: { isSetting: false } });
    expect(await quote(STONE)).toMatchObject({ available: false });
  });

  it("charges the server's price on the order and ignores a price sent by the browser", async () => {
    await save(PRICES).expect(200);
    await order().expect(400);
    await order({ ...STONE, shape: "PEAR" }).expect(400);
    const { body } = await order({ ...STONE, priceCents: 1 }, { sizeToConfirm: true }).expect(201);
    expect(body.order.subtotalCents).toBe(100000 + 90000);
    const item = await prisma.orderItem.findFirstOrThrow({});
    expect(JSON.stringify(item.selectedOptions)).toContain("1.5ct oval lab diamond");
    // A later price change leaves the order as it was paid.
    await save([{ ...LAB, priceCents: 500 }]).expect(200);
    expect((await prisma.orderItem.findFirstOrThrow({})).unitPriceCents).toBe(190000);
  });

  it("lists settings by any cut they take", async () => {
    const find = async (query: string) =>
      (await request(app).get(`/api/products?${query}`).expect(200)).body.items.map(
        (ring: { slug: string }) => ring.slug,
      );
    expect(await find("setting=true")).toEqual([SLUG]);
    expect(await find("setting=true&shape=OVAL")).toEqual([SLUG]);
    expect(await find("setting=true&shape=PEAR")).toEqual([]);
    expect(await find("shape=OVAL")).not.toContain(SLUG);
  });
});
