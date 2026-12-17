import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { disconnectTestDb, prisma, resetAndSeedTestDb } from "./helpers";
import { resetOrderRateLimit } from "../lib/orderRateLimit";
import { releaseExpiredReservations } from "../lib/stockReservations";
import {
  clearTestPaymentEnv,
  installMockRazorpayFetch,
  TEST_RAZORPAY_WEBHOOK_SECRET,
  webhookSignature,
} from "./razorpayTestUtils";

let app: import("express").Express;
let razorpay: ReturnType<typeof installMockRazorpayFetch>;
let previousProvider: string | undefined;
let previousNodeEnv: string | undefined;
let previousRazorpayKeyId: string | undefined;
let previousRazorpayKeySecret: string | undefined;
let previousRazorpayWebhookSecret: string | undefined;

async function getVariant(slug: string, ringSize: string) {
  const product = await prisma.product.findUnique({ where: { slug }, include: { variants: true } });
  if (!product) throw new Error(`missing product ${slug}`);
  const variant = product.variants.find((x) => x.ringSize === ringSize);
  if (!variant) throw new Error(`missing variant ${slug} ${ringSize}`);
  return { product, variant };
}

function orderPayload(variantId: number, quantity: number, idempotencyKey: string) {
  return {
    idempotencyKey,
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
    items: [{ variantId, quantity }],
  };
}

async function createFakeOrder(
  slug = "alpha-diamond-solitaire",
  ringSize = "5",
  quantity = 1,
  idempotencyKey = "idem_fake_order_000001"
) {
  const { variant } = await getVariant(slug, ringSize);
  const res = await request(app)
    .post("/api/orders")
    .send(orderPayload(variant.id, quantity, idempotencyKey))
    .expect(201);
  const payment = res.body.payment as {
    provider: string;
    fakeOrderId: string;
    amountCents: number;
    currency: string;
  };
  expect(payment.provider).toBe("fake");
  return {
    orderNumber: res.body.order.orderNumber as string,
    order: res.body.order,
    payment,
    fakeOrderId: payment.fakeOrderId,
    variant,
  };
}

function verifyFake(orderNumber: string, fakeOrderId: string) {
  return request(app)
    .post(`/api/orders/${orderNumber}/payment/fake/verify`)
    .send({ fake_order_id: fakeOrderId });
}

function failFake(orderNumber: string, fakeOrderId: string) {
  return request(app)
    .post(`/api/orders/${orderNumber}/payment/fake/fail`)
    .send({ fake_order_id: fakeOrderId });
}

function restoreEnv(key: string, value: string | undefined) {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}

describe("Development-only fake payment provider", () => {
  beforeAll(async () => {
    previousProvider = process.env.PAYMENT_PROVIDER;
    previousNodeEnv = process.env.NODE_ENV;
    previousRazorpayKeyId = process.env.RAZORPAY_KEY_ID;
    previousRazorpayKeySecret = process.env.RAZORPAY_KEY_SECRET;
    previousRazorpayWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    process.env.NODE_ENV = "test";
    process.env.PAYMENT_PROVIDER = "fake";
    clearTestPaymentEnv();
    razorpay = installMockRazorpayFetch();
    await resetAndSeedTestDb();
    const mod = await import("../app");
    app = mod.createApp();
  });

  beforeEach(async () => {
    resetOrderRateLimit();
    await resetAndSeedTestDb();
    razorpay.reset();
  });

  afterAll(async () => {
    clearTestPaymentEnv();
    restoreEnv("RAZORPAY_KEY_ID", previousRazorpayKeyId);
    restoreEnv("RAZORPAY_KEY_SECRET", previousRazorpayKeySecret);
    restoreEnv("RAZORPAY_WEBHOOK_SECRET", previousRazorpayWebhookSecret);
    restoreEnv("PAYMENT_PROVIDER", previousProvider);
    restoreEnv("NODE_ENV", previousNodeEnv);
    vi.unstubAllGlobals();
    await disconnectTestDb();
  });

  it("enables online payment with the fake provider and no Razorpay keys", async () => {
    const res = await request(app).get("/api/settings").expect(200);
    expect(res.body.settings).toMatchObject({
      onlinePaymentAvailable: true,
      paymentProvider: "fake",
      configured: true,
      stockReservationMinutes: 30,
    });
    const serialized = JSON.stringify(res.body);
    expect(serialized).not.toContain("fake_order_");
    expect(razorpay.calls).toHaveLength(0);
  });

  it("creates a server-priced fake-payment order, reserves stock, and reuses the session on idempotent retry", async () => {
    await prisma.storeSettings.update({
      where: { id: 1 },
      data: { configured: true, shippingFeeCents: 1500, importDutyRateBps: 500 }, // $15 shipping, 5% duty
    });
    const { variant } = await getVariant("alpha-diamond-solitaire", "5"); // price 99500, stock 2
    const payload = orderPayload(variant.id, 1, "idem_fake_order_000001");

    const before = Date.now();
    const first = await request(app).post("/api/orders").send(payload).expect(201);

    expect(first.body.idempotent).toBe(false);
    expect(first.body.order).toMatchObject({
      paymentMethod: "RAZORPAY",
      paymentStatus: "AWAITING_PAYMENT",
      status: "PENDING",
      subtotalCents: 99500,
      shippingCents: 1500,
      importDutyCents: 4975,
      importDutyRateBps: 500,
      totalCents: 105975,
      currency: "USD",
      paidAt: null,
    });
    expect(first.body.payment).toMatchObject({
      provider: "fake",
      amountCents: 105975,
      currency: "USD",
    });
    const fakeOrderId = first.body.payment.fakeOrderId as string;
    expect(fakeOrderId).toMatch(/^fake_order_[a-f0-9]{24}$/);
    expect(first.body.payment).not.toHaveProperty("keyId");
    expect(first.body.payment).not.toHaveProperty("razorpayOrderId");

    const expiry = Date.parse(first.body.payment.stockReservationExpiresAt);
    expect(expiry).toBeGreaterThan(before + 29 * 60 * 1000);

    // Stock is reserved and the fake provider order id is stored server-side.
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(1);
    const stored = await prisma.order.findUniqueOrThrow({ where: { orderNumber: first.body.order.orderNumber } });
    expect(stored.razorpayOrderId).toBe(fakeOrderId);
    expect(stored.stockReleaseAt).not.toBeNull();
    expect(stored.stockReleaseAt!.getTime()).toBe(expiry);

    // Same idempotency key returns the same order and payment session.
    const second = await request(app).post("/api/orders").send(payload).expect(200);
    expect(second.body.idempotent).toBe(true);
    expect(second.body.order.orderNumber).toBe(first.body.order.orderNumber);
    expect(second.body.payment).toEqual(first.body.payment);
    expect(await prisma.order.count()).toBe(1);
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(1);
    expect(razorpay.calls).toHaveLength(0);
  });

  it("verifies a successful fake payment exactly once and keeps the reserved stock", async () => {
    const created = await createFakeOrder(
      "alpha-diamond-solitaire",
      "5",
      1,
      "idem_fake_paid_000001"
    );

    const paid = await verifyFake(created.orderNumber, created.fakeOrderId).expect(200);
    expect(paid.body.verified).toBe(true);
    expect(paid.body.alreadyVerified).toBe(false);
    expect(paid.body.order.paymentStatus).toBe("PAID");
    expect(paid.body.order.status).toBe("PENDING");
    expect(paid.body.order.paidAt).toBeTruthy();
    expect(paid.body.order).not.toHaveProperty("razorpayPaymentId");

    const stored = await prisma.order.findUniqueOrThrow({ where: { orderNumber: created.orderNumber } });
    expect(stored.paymentStatus).toBe("PAID");
    expect(stored.razorpayPaymentId).toMatch(/^fake_pay_[a-f0-9]{24}$/);
    expect(stored.stockReleaseAt).toBeNull();
    expect(stored.stockReleasedAt).toBeNull();
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: created.variant.id } })).stock).toBe(1);

    const paidAt = stored.paidAt!.getTime();
    const paymentId = stored.razorpayPaymentId;

    // Repeating verification is idempotent: paid once, same payment id/timestamp.
    const second = await verifyFake(created.orderNumber, created.fakeOrderId).expect(200);
    expect(second.body.verified).toBe(true);
    expect(second.body.alreadyVerified).toBe(true);
    const refreshed = await prisma.order.findUniqueOrThrow({ where: { orderNumber: created.orderNumber } });
    expect(refreshed.paidAt!.getTime()).toBe(paidAt);
    expect(refreshed.razorpayPaymentId).toBe(paymentId);

    // Idempotent order retry returns the paid order without a payment session.
    const retry = await request(app)
      .post("/api/orders")
      .send(orderPayload(created.variant.id, 1, "idem_fake_paid_000001"))
      .expect(200);
    expect(retry.body.idempotent).toBe(true);
    expect(retry.body.order.paymentStatus).toBe("PAID");
    expect(retry.body.payment).toBeNull();
  });

  it("rejects mismatched fake order ids and leaves the order awaiting payment", async () => {
    const created = await createFakeOrder(
      "alpha-diamond-solitaire",
      "5",
      1,
      "idem_fake_mismatch_000001"
    );

    const badVerify = await verifyFake(created.orderNumber, "fake_order_attacker").expect(400);
    expect(badVerify.body.error).toMatch(/does not match this order/i);
    const badFail = await failFake(created.orderNumber, "fake_order_attacker").expect(400);
    expect(badFail.body.error).toMatch(/does not match this order/i);
    await request(app)
      .post(`/api/orders/${created.orderNumber}/payment/fake/verify`)
      .send({})
      .expect(400);

    const stored = await prisma.order.findUniqueOrThrow({ where: { orderNumber: created.orderNumber } });
    expect(stored.paymentStatus).toBe("AWAITING_PAYMENT");
    expect(stored.paidAt).toBeNull();
    expect(stored.razorpayPaymentId).toBeNull();
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: created.variant.id } })).stock).toBe(1);
  });

  it("marks a fake payment failed without releasing stock, then allows a later successful verification", async () => {
    const created = await createFakeOrder(
      "alpha-diamond-solitaire",
      "5",
      1,
      "idem_fake_fail_000001"
    );

    const failed = await failFake(created.orderNumber, created.fakeOrderId).expect(200);
    expect(failed.body.failed).toBe(true);
    expect(failed.body.order.paymentStatus).toBe("PAYMENT_FAILED");

    const afterFail = await prisma.order.findUniqueOrThrow({ where: { orderNumber: created.orderNumber } });
    expect(afterFail.paymentStatus).toBe("PAYMENT_FAILED");
    expect(afterFail.paidAt).toBeNull();
    expect(afterFail.stockReleasedAt).toBeNull(); // still within the 30-minute window
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: created.variant.id } })).stock).toBe(1);

    // The same idempotency key still returns the reserved fake session to retry.
    const retry = await request(app)
      .post("/api/orders")
      .send(orderPayload(created.variant.id, 1, "idem_fake_fail_000001"))
      .expect(200);
    expect(retry.body.order.paymentStatus).toBe("PAYMENT_FAILED");
    expect(retry.body.payment.fakeOrderId).toBe(created.fakeOrderId);

    const paid = await verifyFake(created.orderNumber, created.fakeOrderId).expect(200);
    expect(paid.body.order.paymentStatus).toBe("PAID");

    // A late failure must not downgrade an already-paid order.
    const lateFail = await failFake(created.orderNumber, created.fakeOrderId).expect(200);
    expect(lateFail.body.order.paymentStatus).toBe("PAID");
    expect(lateFail.body.failed).toBe(false);
    const finalOrder = await prisma.order.findUniqueOrThrow({ where: { orderNumber: created.orderNumber } });
    expect(finalOrder.paymentStatus).toBe("PAID");
  });

  it("releases fake-payment stock after 30 minutes exactly once and refuses expired idempotent reuse", async () => {
    const created = await createFakeOrder(
      "alpha-diamond-solitaire",
      "5",
      2,
      "idem_fake_expire_000001"
    );
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: created.variant.id } })).stock).toBe(0);

    await prisma.order.update({
      where: { orderNumber: created.orderNumber },
      data: { stockReleaseAt: new Date(Date.now() - 1000) },
    });

    const res = await request(app).get(`/api/orders/${created.orderNumber}`).expect(200);
    expect(res.body.order.paymentStatus).toBe("PAYMENT_FAILED");
    expect(res.body.order.status).toBe("CANCELLED");

    const stored = await prisma.order.findUniqueOrThrow({ where: { orderNumber: created.orderNumber } });
    expect(stored.status).toBe("CANCELLED");
    expect(stored.expiryCancelledAt).not.toBeNull();
    expect(stored.stockReleasedAt).not.toBeNull();
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: created.variant.id } })).stock).toBe(2);

    // Repeated sweeps never restore stock twice, and the old key is expired.
    expect(await releaseExpiredReservations()).toBe(0);
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: created.variant.id } })).stock).toBe(2);
    const reuse = await request(app)
      .post("/api/orders")
      .send(orderPayload(created.variant.id, 1, "idem_fake_expire_000001"))
      .expect(409);
    expect(reuse.body.details?.reason).toBe("ORDER_EXPIRED");

    const fresh = await request(app)
      .post("/api/orders")
      .send(orderPayload(created.variant.id, 1, "idem_fake_expire_000002"))
      .expect(201);
    expect(fresh.body.payment.provider).toBe("fake");
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: created.variant.id } })).stock).toBe(1);
  });

  it("re-reserves stock when a fake payment succeeds after expiry", async () => {
    const created = await createFakeOrder(
      "alpha-diamond-solitaire",
      "5",
      1,
      "idem_fake_late_000001"
    );
    await prisma.order.update({
      where: { orderNumber: created.orderNumber },
      data: { stockReleaseAt: new Date(Date.now() - 1000) },
    });
    await releaseExpiredReservations();
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: created.variant.id } })).stock).toBe(2);

    const paid = await verifyFake(created.orderNumber, created.fakeOrderId).expect(200);
    expect(paid.body.order.paymentStatus).toBe("PAID");
    const stored = await prisma.order.findUniqueOrThrow({ where: { orderNumber: created.orderNumber } });
    expect(stored.status).toBe("PENDING");
    expect(stored.expiryCancelledAt).toBeNull();
    expect(stored.paymentStatus).toBe("PAID");
    expect(stored.stockReleasedAt).toBeNull();
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: created.variant.id } })).stock).toBe(1);
  });

  it("ignores signed Razorpay webhooks that reference a fake provider order", async () => {
    const created = await createFakeOrder(
      "alpha-diamond-solitaire",
      "5",
      1,
      "idem_fake_webhook_000001"
    );

    process.env.RAZORPAY_WEBHOOK_SECRET = TEST_RAZORPAY_WEBHOOK_SECRET;
    try {
      const payload = {
        event: "order.paid",
        payload: {
          order: {
            entity: {
              id: created.fakeOrderId,
              amount: created.payment.amountCents,
              currency: "USD",
            },
          },
          payment: {
            entity: {
              id: "pay_test_fake_webhook",
              order_id: created.fakeOrderId,
              amount: created.payment.amountCents,
              currency: "USD",
            },
          },
        },
      };
      const raw = JSON.stringify(payload);
      const res = await request(app)
        .post("/api/payments/razorpay/webhook")
        .set("Content-Type", "application/json")
        .set("X-Razorpay-Event-Id", "evt_fake_provider_guard_1")
        .set("X-Razorpay-Signature", webhookSignature(raw))
        .send(raw)
        .expect(200);
      expect(res.body.ignored).toBe(true);

      const stored = await prisma.order.findUniqueOrThrow({ where: { orderNumber: created.orderNumber } });
      expect(stored.paymentStatus).toBe("AWAITING_PAYMENT");
      expect(stored.paidAt).toBeNull();
      expect(stored.razorpayPaymentId).toBeNull();
    } finally {
      delete process.env.RAZORPAY_WEBHOOK_SECRET;
    }
  });

  it("does not expose fake payment routes when the provider is not fake", async () => {
    process.env.PAYMENT_PROVIDER = "razorpay";
    try {
      const res = await request(app)
        .post("/api/orders/JER-00000000000000000000/payment/fake/verify")
        .send({ fake_order_id: "fake_order_attacker" });
      expect(res.status).toBe(404);
    } finally {
      process.env.PAYMENT_PROVIDER = "fake";
    }
  });

  it("keeps fake payment routes and provider unreachable when NODE_ENV=production", async () => {
    process.env.NODE_ENV = "production";
    try {
      const res = await request(app)
        .post("/api/orders/JER-00000000000000000000/payment/fake/verify")
        .send({ fake_order_id: "fake_order_attacker" });
      expect(res.status).toBe(404);

      const settings = await request(app).get("/api/settings").expect(200);
      expect(settings.body.settings.paymentProvider).toBe("razorpay");
      expect(settings.body.settings.onlinePaymentAvailable).toBe(false);
    } finally {
      process.env.NODE_ENV = "test";
    }
  });
});
