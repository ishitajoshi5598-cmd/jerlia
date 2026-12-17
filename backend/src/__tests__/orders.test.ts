import { beforeAll, afterAll, beforeEach, describe, it, expect } from "vitest";
import request from "supertest";
import { resetAndSeedTestDb, disconnectTestDb, getDevDbUrl, prisma } from "./helpers";
import { resetOrderRateLimit } from "../lib/orderRateLimit";

let app: import("express").Express;

async function getVariant(slug: string, ringSize: string) {
  const product = await prisma.product.findUnique({ where: { slug }, include: { variants: true } });
  if (!product) throw new Error(`missing product ${slug}`);
  const v = product.variants.find((x) => x.ringSize === ringSize);
  if (!v) throw new Error(`missing variant ${slug} ${ringSize}`);
  return { product, variant: v };
}

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    idempotencyKey: "idem_test_key_1234567890",
    paymentMethod: "CASH_ON_DELIVERY",
    customer: {
      name: "Jane Doe",
      email: "jane@example.com",
      phone: "+15550001111",
    },
    shippingAddress: {
      line1: "123 Main St",
      line2: "Apt 4",
      city: "New York",
      state: "NY",
      postalCode: "10001",
      country: "United States",
    },
    items: [],
    ...overrides,
  };
}

describe("Cart & Orders API", () => {
  beforeAll(async () => {
    await resetAndSeedTestDb();
    const mod = await import("../app");
    app = mod.createApp();
  });

  beforeEach(async () => {
    // Reset data between tests for isolation (test DB only).
    resetOrderRateLimit();
    await resetAndSeedTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("GET /api/cart/quote returns current price/stock for variants", async () => {
    const { variant } = await getVariant("alpha-diamond-solitaire", "5");
    const res = await request(app).get(`/api/cart/quote?ids=${variant.id}`).expect(200);
    expect(res.body.items).toHaveLength(1);
    const item = res.body.items[0];
    expect(item.variantId).toBe(variant.id);
    expect(item.product.name).toBe("Alpha Diamond Solitaire");
    expect(item.ringSize).toBe("5");
    expect(item.stock).toBe(2);
    expect(item.available).toBe(true);
    // basePrice 100000 + adjustment -500
    expect(item.unitPriceCents).toBe(99500);
    expect(item.currency).toBe("USD");
  });

  it("places a successful COD order, snapshots price/name/size, and decrements stock", async () => {
    const { product, variant } = await getVariant("alpha-diamond-solitaire", "5"); // price 99500, stock 2
    const payload = validPayload({ items: [{ variantId: variant.id, quantity: 2 }] });

    const res = await request(app).post("/api/orders").send(payload).expect(201);
    expect(res.body.idempotent).toBe(false);
    const order = res.body.order;
    expect(order.orderNumber).toMatch(/^JER-[A-Z0-9]+$/);
    expect(order.paymentMethod).toBe("CASH_ON_DELIVERY");
    expect(order.status).toBe("PENDING");
    expect(order.subtotalCents).toBe(99500 * 2);
    expect(order.shippingCents).toBeNull();
    expect(order.taxCents).toBeNull();
    expect(order.totalCents).toBe(99500 * 2);
    expect(order.currency).toBe("USD");
    expect(order.items).toHaveLength(1);
    expect(order.items[0].productName).toBe(product.name);
    expect(order.items[0].ringSize).toBe("5");
    expect(order.items[0].unitPriceCents).toBe(99500);
    expect(order.items[0].quantity).toBe(2);
    expect(order.items[0].lineTotalCents).toBe(199000);

    // Stock decremented in DB.
    const refreshed = await prisma.productVariant.findUnique({ where: { id: variant.id } });
    expect(refreshed?.stock).toBe(0);

    // Confirmation endpoint returns safe order (no PII fields present).
    const confirm = await request(app).get(`/api/orders/${order.orderNumber}`).expect(200);
    expect(confirm.body.order.orderNumber).toBe(order.orderNumber);
    expect(confirm.body.order).not.toHaveProperty("id");
    expect(confirm.body.order).not.toHaveProperty("email");
    expect(confirm.body.order).not.toHaveProperty("customerName");
    expect(confirm.body.order).not.toHaveProperty("phone");
    expect(confirm.body.order).not.toHaveProperty("addressLine1");
    expect(confirm.body.order.items[0]).not.toHaveProperty("id");
  });

  it("ignores tampered client price and uses server-computed price", async () => {
    const { variant } = await getVariant("alpha-diamond-solitaire", "5"); // real 99500
    const payload = validPayload({
      idempotencyKey: "idem_tamper_1234567890",
      items: [{ variantId: variant.id, quantity: 1, unitPriceCents: 1, price: 0.01, total: 1 }],
    });

    const res = await request(app).post("/api/orders").send(payload).expect(201);
    expect(res.body.order.items[0].unitPriceCents).toBe(99500);
    expect(res.body.order.totalCents).toBe(99500);

    // Extra price fields must not be stored anywhere on the order.
    const stored = await prisma.order.findUnique({
      where: { orderNumber: res.body.order.orderNumber },
      include: { items: true },
    });
    expect(stored?.totalCents).toBe(99500);
    expect(stored?.items[0].unitPriceCents).toBe(99500);
  });

  it("rejects insufficient stock and does not create an order or decrement stock", async () => {
    const { variant } = await getVariant("alpha-diamond-solitaire", "5"); // stock 2
    const payload = validPayload({
      idempotencyKey: "idem_oos_1234567890",
      items: [{ variantId: variant.id, quantity: 3 }],
    });

    const res = await request(app).post("/api/orders").send(payload).expect(409);
    expect(res.body.error).toMatch(/insufficient stock/i);
    expect(res.body.details?.variantId).toBe(variant.id);
    expect(res.body.details?.available).toBe(2);

    const refreshed = await prisma.productVariant.findUnique({ where: { id: variant.id } });
    expect(refreshed?.stock).toBe(2);
    const orderCount = await prisma.order.count();
    expect(orderCount).toBe(0);
  });

  it("prevents two simultaneous orders for the last item", async () => {
    const { variant } = await getVariant("beta-emerald-halo", "5"); // stock 1
    const payloadA = validPayload({
      idempotencyKey: "idem_race_a_1234567890",
      items: [{ variantId: variant.id, quantity: 1 }],
      customer: { name: "Alice", email: "alice@example.com", phone: "+15550002222" },
    });
    const payloadB = validPayload({
      idempotencyKey: "idem_race_b_1234567890",
      items: [{ variantId: variant.id, quantity: 1 }],
      customer: { name: "Bob", email: "bob@example.com", phone: "+15550003333" },
    });

    const [a, b] = await Promise.all([
      request(app).post("/api/orders").send(payloadA),
      request(app).post("/api/orders").send(payloadB),
    ]);

    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([201, 409]);

    const success = a.status === 201 ? a : b;
    const fail = a.status === 409 ? a : b;
    expect(success.body.order.orderNumber).toMatch(/^JER-[A-Z0-9]+$/);
    expect(fail.body.error).toMatch(/insufficient stock/i);

    const refreshed = await prisma.productVariant.findUnique({ where: { id: variant.id } });
    expect(refreshed?.stock).toBe(0);
    const orders = await prisma.order.findMany();
    expect(orders).toHaveLength(1);
  });

  it("reuses the same order for a repeated idempotency key (no double-create, no double-decrement)", async () => {
    const { variant } = await getVariant("alpha-diamond-solitaire", "5"); // stock 2
    const payload = validPayload({
      idempotencyKey: "idem_repeat_1234567890",
      items: [{ variantId: variant.id, quantity: 1 }],
    });

    const first = await request(app).post("/api/orders").send(payload).expect(201);
    const second = await request(app).post("/api/orders").send(payload).expect(200);

    expect(second.body.idempotent).toBe(true);
    expect(second.body.order.orderNumber).toBe(first.body.order.orderNumber);

    const orders = await prisma.order.findMany({ where: { idempotencyKey: "idem_repeat_1234567890" } });
    expect(orders).toHaveLength(1);

    const refreshed = await prisma.productVariant.findUnique({ where: { id: variant.id } });
    expect(refreshed?.stock).toBe(1); // decremented once
  });

  it("creates a single order for concurrent requests with the same idempotency key", async () => {
    const { variant } = await getVariant("alpha-diamond-solitaire", "5"); // stock 2
    const payload = validPayload({
      idempotencyKey: "idem_concurrent_1234567890",
      items: [{ variantId: variant.id, quantity: 1 }],
    });

    const [a, b] = await Promise.all([
      request(app).post("/api/orders").send(payload),
      request(app).post("/api/orders").send(payload),
    ]);

    for (const r of [a, b]) {
      expect([200, 201]).toContain(r.status);
    }
    expect(a.body.order.orderNumber).toBe(b.body.order.orderNumber);

    const orders = await prisma.order.findMany({ where: { idempotencyKey: "idem_concurrent_1234567890" } });
    expect(orders).toHaveLength(1);

    const refreshed = await prisma.productVariant.findUnique({ where: { id: variant.id } });
    expect(refreshed?.stock).toBe(1); // decremented only once
  });

  it("validates input and rejects bad requests (no order created)", async () => {
    const { variant } = await getVariant("alpha-diamond-solitaire", "5");

    const badEmail = await request(app)
      .post("/api/orders")
      .send(validPayload({ idempotencyKey: "idem_bad_email_123456", customer: { name: "J", email: "nope", phone: "+15550001111" }, items: [{ variantId: variant.id, quantity: 1 }] }))
      .expect(400);
    expect(badEmail.body.error).toBe("Invalid request");

    const missingAddress = await request(app)
      .post("/api/orders")
      .send(validPayload({ idempotencyKey: "idem_bad_addr_1234567", shippingAddress: { line1: "", city: "", postalCode: "", country: "" }, items: [{ variantId: variant.id, quantity: 1 }] }))
      .expect(400);
    expect(missingAddress.body.error).toBe("Invalid request");

    expect(await prisma.order.count()).toBe(0);
  });

  it("rate-limits repeated order attempts per client IP", async () => {
    for (let i = 0; i < 10; i += 1) {
      const res = await request(app).post("/api/orders").send({});
      expect(res.status).toBe(400);
    }

    const blocked = await request(app).post("/api/orders").send({});
    expect(blocked.status).toBe(429);
    expect(blocked.headers["retry-after"]).toBeDefined();
    expect(blocked.body.error).toMatch(/too many order attempts/i);
    expect(await prisma.order.count()).toBe(0);
  });

  it("does not modify the development database", async () => {
    const devUrl = getDevDbUrl();
    const { PrismaClient } = await import("@prisma/client");
    const dev = new PrismaClient({ datasources: { db: { url: devUrl } } });
    const count = await dev.product.count();
    await dev.$disconnect();
    expect(count).toBeGreaterThanOrEqual(16);
  });
});
