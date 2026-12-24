import { beforeAll, afterAll, beforeEach, describe, it, expect, vi } from "vitest";
import request from "supertest";
import { resetAndSeedTestDb, disconnectTestDb, getDevDbUrl, prisma } from "./helpers";
import { resetOrderRateLimit } from "../lib/orderRateLimit";
import {
  TEST_RAZORPAY_KEY_ID,
  TEST_RAZORPAY_KEY_SECRET,
  clearTestPaymentEnv,
  installMockRazorpayFetch,
  setTestPaymentEnv,
} from "./razorpayTestUtils";

let app: import("express").Express;
let razorpay: ReturnType<typeof installMockRazorpayFetch>;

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
    paymentMethod: "RAZORPAY",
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

describe("Cart, settings & Orders API", () => {
  beforeAll(async () => {
    setTestPaymentEnv();
    razorpay = installMockRazorpayFetch();
    await resetAndSeedTestDb();
    const mod = await import("../app");
    app = mod.createApp();
  });

  beforeEach(async () => {
    // Reset data between tests for isolation (test DB only).
    resetOrderRateLimit();
    await resetAndSeedTestDb();
    razorpay.reset();
  });

  afterAll(async () => {
    clearTestPaymentEnv();
    vi.unstubAllGlobals();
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

  it("GET /api/settings exposes configured rates and payment availability without secrets", async () => {
    const res = await request(app).get("/api/settings").expect(200);
    expect(res.body.settings).toMatchObject({
      configured: true,
      shippingFeeCents: 0,
      importDutyRateBps: 0,
      onlinePaymentAvailable: true,
      stockReservationMinutes: 30,
    });
    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain(TEST_RAZORPAY_KEY_ID);
    expect(serialized).not.toContain(TEST_RAZORPAY_KEY_SECRET);
    expect(res.body.settings).not.toHaveProperty("sellerLegalName");
    expect(res.body.settings).not.toHaveProperty("sellerAddress");
    expect(res.body.settings).not.toHaveProperty("sellerGstin");
    expect(res.body.settings).not.toHaveProperty("sellerIec");
    expect(res.body.settings).not.toHaveProperty("sellerLutReference");
    expect(res.body.settings).not.toHaveProperty("sellerDetailsComplete");
  });

  it("creates an awaiting-payment order, snapshots totals, reserves stock, and creates the Razorpay order for the server amount", async () => {
    const { product, variant } = await getVariant("alpha-diamond-solitaire", "5"); // price 99500, stock 2
    const payload = validPayload({ items: [{ variantId: variant.id, quantity: 2 }] });

    const before = Date.now();
    const res = await request(app).post("/api/orders").send(payload).expect(201);
    const after = Date.now();

    expect(res.body.idempotent).toBe(false);
    const order = res.body.order;
    expect(order.orderNumber).toMatch(/^JER-[A-Z0-9]+$/);
    expect(order.paymentMethod).toBe("RAZORPAY");
    expect(order.paymentStatus).toBe("AWAITING_PAYMENT");
    expect(order.status).toBe("PENDING");
    expect(order.subtotalCents).toBe(99500 * 2);
    expect(order.shippingCents).toBe(0);
    expect(order.taxCents).toBeNull();
    expect(order.importDutyCents).toBe(0);
    expect(order.importDutyRateBps).toBe(0);
    expect(order.totalCents).toBe(99500 * 2);
    expect(order.currency).toBe("USD");
    expect(order.paidAt).toBeNull();
    expect(order.items).toHaveLength(1);
    expect(order.items[0].productName).toBe(product.name);
    expect(order.items[0].ringSize).toBe("5");
    expect(order.items[0].unitPriceCents).toBe(99500);
    expect(order.items[0].quantity).toBe(2);
    expect(order.items[0].lineTotalCents).toBe(199000);

    // Payment session returned for Razorpay Checkout.
    expect(res.body.payment).toMatchObject({
      provider: "razorpay",
      keyId: TEST_RAZORPAY_KEY_ID,
      razorpayOrderId: "order_test_00000001",
      amountCents: 199000,
      currency: "USD",
    });
    expect(Date.parse(res.body.payment.stockReservationExpiresAt)).toBeGreaterThan(before + 29 * 60 * 1000);
    expect(Date.parse(res.body.payment.stockReservationExpiresAt)).toBeLessThan(after + 31 * 60 * 1000);

    // Razorpay order created server-side with the server-calculated amount.
    expect(razorpay.calls).toHaveLength(1);
    const call = razorpay.calls[0];
    expect(call.url).toBe("https://api.razorpay.com/v1/orders");
    expect(call.method).toBe("POST");
    expect(call.body).toMatchObject({
      amount: 199000,
      currency: "USD",
      receipt: order.orderNumber,
      notes: { orderNumber: order.orderNumber },
    });
    const expectedAuth = `Basic ${Buffer.from(`${TEST_RAZORPAY_KEY_ID}:${TEST_RAZORPAY_KEY_SECRET}`).toString("base64")}`;
    expect(call.headers.Authorization).toBe(expectedAuth);

    // Stock reserved (decremented) in DB with a 30-minute release time.
    const refreshed = await prisma.productVariant.findUnique({ where: { id: variant.id } });
    expect(refreshed?.stock).toBe(0);
    const stored = await prisma.order.findUniqueOrThrow({ where: { orderNumber: order.orderNumber }, include: { items: true } });
    expect(stored.razorpayOrderId).toBe("order_test_00000001");
    expect(stored.items[0].hsCode).toBe("7113"); // snapshotted from the product
    expect(stored.stockReleaseAt).not.toBeNull();
    expect(stored.stockReleaseAt!.getTime()).toBeGreaterThan(before + 29 * 60 * 1000);
    expect(stored.stockReleaseAt!.getTime()).toBeLessThan(after + 31 * 60 * 1000);

    // Confirmation endpoint returns safe order (no PII fields present).
    const confirm = await request(app).get(`/api/orders/${order.orderNumber}`).expect(200);
    expect(confirm.body.order.orderNumber).toBe(order.orderNumber);
    expect(confirm.body.order.paymentStatus).toBe("AWAITING_PAYMENT");
    expect(confirm.body.order).not.toHaveProperty("id");
    expect(confirm.body.order).not.toHaveProperty("email");
    expect(confirm.body.order).not.toHaveProperty("customerName");
    expect(confirm.body.order).not.toHaveProperty("phone");
    expect(confirm.body.order).not.toHaveProperty("addressLine1");
    expect(confirm.body.order).not.toHaveProperty("razorpayOrderId");
    expect(confirm.body.order.items[0]).not.toHaveProperty("id");
  });

  it("computes shipping and import duty on the server and snapshots the admin settings", async () => {
    await prisma.storeSettings.update({
      where: { id: 1 },
      data: { configured: true, shippingFeeCents: 1500, importDutyRateBps: 500 }, // $15 shipping, 5.00% duty
    });
    const { variant } = await getVariant("alpha-diamond-solitaire", "5"); // price 99500
    const payload = validPayload({
      idempotencyKey: "idem_duty_1234567890",
      items: [{ variantId: variant.id, quantity: 1 }],
    });

    const res = await request(app).post("/api/orders").send(payload).expect(201);
    const order = res.body.order;
    expect(order.subtotalCents).toBe(99500);
    expect(order.shippingCents).toBe(1500);
    expect(order.importDutyCents).toBe(4975); // 99500 * 5% rounded to cents
    expect(order.importDutyRateBps).toBe(500);
    expect(order.totalCents).toBe(99500 + 1500 + 4975);
    expect(razorpay.calls[0].body.amount).toBe(99500 + 1500 + 4975);
    expect(res.body.payment.amountCents).toBe(99500 + 1500 + 4975);
  });

  it("refuses checkout until an admin has configured shipping and import duty", async () => {
    await prisma.storeSettings.update({
      where: { id: 1 },
      data: { configured: false, shippingFeeCents: 0, importDutyRateBps: 0 },
    });
    const { variant } = await getVariant("alpha-diamond-solitaire", "5");
    const payload = validPayload({
      idempotencyKey: "idem_unconfigured_123456",
      items: [{ variantId: variant.id, quantity: 1 }],
    });

    const res = await request(app).post("/api/orders").send(payload).expect(409);
    expect(res.body.error).toMatch(/not been configured/i);
    expect(res.body.details?.reason).toBe("CHECKOUT_NOT_CONFIGURED");
    expect(await prisma.order.count()).toBe(0);
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(2);
    expect(razorpay.calls).toHaveLength(0);

    const settings = await request(app).get("/api/settings").expect(200);
    expect(settings.body.settings).toMatchObject({
      configured: false,
      shippingFeeCents: 0,
      importDutyRateBps: 0,
    });
  });

  it("refuses checkout when Razorpay keys are missing and only accepts test-mode keys", async () => {
    const { variant } = await getVariant("alpha-diamond-solitaire", "5");
    const payload = validPayload({
      idempotencyKey: "idem_nokeys_1234567890",
      items: [{ variantId: variant.id, quantity: 1 }],
    });

    const previousId = process.env.RAZORPAY_KEY_ID;
    const previousSecret = process.env.RAZORPAY_KEY_SECRET;
    try {
      delete process.env.RAZORPAY_KEY_ID;
      delete process.env.RAZORPAY_KEY_SECRET;

      const missing = await request(app).post("/api/orders").send(payload).expect(503);
      expect(missing.body.details?.reason).toBe("PAYMENT_NOT_CONFIGURED");
      const settings = await request(app).get("/api/settings").expect(200);
      expect(settings.body.settings.onlinePaymentAvailable).toBe(false);

      // Live keys charge real cards, so they are refused outside production.
      process.env.RAZORPAY_KEY_ID = "rzp_live_something";
      process.env.RAZORPAY_KEY_SECRET = TEST_RAZORPAY_KEY_SECRET;
      const live = await request(app).post("/api/orders").send(payload).expect(503);
      expect(live.body.details?.reason).toBe("PAYMENT_NOT_CONFIGURED");
    } finally {
      if (previousId === undefined) delete process.env.RAZORPAY_KEY_ID;
      else process.env.RAZORPAY_KEY_ID = previousId;
      if (previousSecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
      else process.env.RAZORPAY_KEY_SECRET = previousSecret;
    }

    expect(await prisma.order.count()).toBe(0);
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(2);
    expect(razorpay.calls).toHaveLength(0);
  });

  it("ignores tampered client prices and amounts and charges the server total", async () => {
    const { variant } = await getVariant("alpha-diamond-solitaire", "5"); // real 99500
    const payload = validPayload({
      idempotencyKey: "idem_tamper_1234567890",
      amount: 1,
      amountCents: 1,
      total: 0.01,
      totalCents: 1,
      currency: "INR",
      items: [{ variantId: variant.id, quantity: 1, unitPriceCents: 1, lineTotalCents: 1, price: 0.01, total: 1 }],
    });

    const res = await request(app).post("/api/orders").send(payload).expect(201);
    expect(res.body.order.items[0].unitPriceCents).toBe(99500);
    expect(res.body.order.totalCents).toBe(99500);
    expect(res.body.order.currency).toBe("USD");
    expect(res.body.payment.amountCents).toBe(99500);

    // Razorpay order was created for the server-calculated amount only.
    expect(razorpay.calls).toHaveLength(1);
    expect(razorpay.calls[0].body.amount).toBe(99500);
    expect(razorpay.calls[0].body.currency).toBe("USD");

    // Extra client fields must not be stored anywhere on the order.
    const stored = await prisma.order.findUnique({
      where: { orderNumber: res.body.order.orderNumber },
      include: { items: true },
    });
    expect(stored?.totalCents).toBe(99500);
    expect(stored?.currency).toBe("USD");
    expect(stored?.items[0].unitPriceCents).toBe(99500);
  });

  it("rejects Cash on Delivery for new orders", async () => {
    const { variant } = await getVariant("alpha-diamond-solitaire", "5");
    const res = await request(app)
      .post("/api/orders")
      .send(
        validPayload({
          idempotencyKey: "idem_cod_123456789012",
          paymentMethod: "CASH_ON_DELIVERY",
          items: [{ variantId: variant.id, quantity: 1 }],
        })
      )
      .expect(400);
    expect(res.body.error).toBe("Invalid request");
    expect(await prisma.order.count()).toBe(0);
    expect(razorpay.calls).toHaveLength(0);
  });

  it("accepts US-only shipping addresses with a US state and ZIP code", async () => {
    const { variant } = await getVariant("alpha-diamond-solitaire", "5");

    const cases = [
      { country: "Canada", state: "ON", postalCode: "M5V 3L9" },
      { country: "United States", state: "Ontario", postalCode: "10001" },
      { country: "United States", state: "NY", postalCode: "1234" },
      { country: "United States", state: "NY", postalCode: "ABCDE" },
      { country: "United States", state: "", postalCode: "10001" },
      { country: "", state: "NY", postalCode: "10001" },
    ];

    for (const [index, address] of cases.entries()) {
      const res = await request(app)
        .post("/api/orders")
        .send(
          validPayload({
            idempotencyKey: `idem_badaddr_${index}_1234567890`,
            shippingAddress: { line1: "1 Main St", city: "New York", ...address },
            items: [{ variantId: variant.id, quantity: 1 }],
          })
        )
        .expect(400);
      expect(res.body.error).toBe("Invalid request");
    }
    expect(await prisma.order.count()).toBe(0);
    expect(razorpay.calls).toHaveLength(0);

    // State names and ZIP+4 are accepted and normalized to the US state code.
    const ok = await request(app)
      .post("/api/orders")
      .send(
        validPayload({
          idempotencyKey: "idem_usaddr_1234567890",
          shippingAddress: {
            line1: "1 Main St",
            city: "Albany",
            state: "New York",
            postalCode: "12207-1234",
            country: "USA",
          },
          items: [{ variantId: variant.id, quantity: 1 }],
        })
      )
      .expect(201);
    const stored = await prisma.order.findUniqueOrThrow({ where: { orderNumber: ok.body.order.orderNumber } });
    expect(stored.state).toBe("NY");
    expect(stored.postalCode).toBe("12207-1234");
    expect(stored.country).toBe("United States");
  });

  it("rejects insufficient stock and does not create an order, decrement stock, or call Razorpay", async () => {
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
    expect(razorpay.calls).toHaveLength(0);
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
    expect(razorpay.calls).toHaveLength(1);
  });

  it("reuses the same order and Razorpay order for a repeated idempotency key", async () => {
    const { variant } = await getVariant("alpha-diamond-solitaire", "5"); // stock 2
    const payload = validPayload({
      idempotencyKey: "idem_repeat_1234567890",
      items: [{ variantId: variant.id, quantity: 1 }],
    });

    const first = await request(app).post("/api/orders").send(payload).expect(201);
    const second = await request(app).post("/api/orders").send(payload).expect(200);

    expect(second.body.idempotent).toBe(true);
    expect(second.body.order.orderNumber).toBe(first.body.order.orderNumber);
    expect(second.body.payment.razorpayOrderId).toBe(first.body.payment.razorpayOrderId);
    expect(second.body.payment.amountCents).toBe(first.body.payment.amountCents);

    const orders = await prisma.order.findMany({ where: { idempotencyKey: "idem_repeat_1234567890" } });
    expect(orders).toHaveLength(1);
    expect(razorpay.calls).toHaveLength(1); // no second Razorpay order created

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
    expect(a.body.payment?.razorpayOrderId ?? b.body.payment?.razorpayOrderId).toBeTruthy();

    const orders = await prisma.order.findMany({ where: { idempotencyKey: "idem_concurrent_1234567890" } });
    expect(orders).toHaveLength(1);
    expect(razorpay.calls).toHaveLength(1);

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

    for (const phone of ["", "555123", "+91 98765 43210", "call me 5551234567"]) {
      await request(app)
        .post("/api/orders")
        .send(
          validPayload({
            idempotencyKey: "idem_bad_phone_123456",
            customer: { name: "J", email: "j@example.com", phone },
            items: [{ variantId: variant.id, quantity: 1 }],
          })
        )
        .expect(400);
    }

    const goodAddress = validPayload({ items: [] }).shippingAddress;
    for (const city of ["12345", "Austin2", "New@York"]) {
      await request(app)
        .post("/api/orders")
        .send(
          validPayload({
            idempotencyKey: "idem_bad_city_1234567",
            shippingAddress: { ...goodAddress, city },
            items: [{ variantId: variant.id, quantity: 1 }],
          })
        )
        .expect(400);
    }

    const missingAddress = await request(app)
      .post("/api/orders")
      .send(validPayload({ idempotencyKey: "idem_bad_addr_1234567", shippingAddress: { line1: "", city: "", state: "", postalCode: "", country: "" }, items: [{ variantId: variant.id, quantity: 1 }] }))
      .expect(400);
    expect(missingAddress.body.error).toBe("Invalid request");

    expect(await prisma.order.count()).toBe(0);
    expect(razorpay.calls).toHaveLength(0);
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
