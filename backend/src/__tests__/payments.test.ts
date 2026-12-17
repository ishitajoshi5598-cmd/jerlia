import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { disconnectTestDb, prisma, resetAndSeedTestDb } from "./helpers";
import { resetOrderRateLimit } from "../lib/orderRateLimit";
import { releaseExpiredReservations } from "../lib/stockReservations";
import {
  TEST_RAZORPAY_KEY_ID,
  TEST_RAZORPAY_WEBHOOK_SECRET,
  clearTestPaymentEnv,
  installMockRazorpayFetch,
  paymentSignature,
  setTestPaymentEnv,
  webhookSignature,
} from "./razorpayTestUtils";

let app: import("express").Express;
let razorpay: ReturnType<typeof installMockRazorpayFetch>;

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

async function createOrder(
  slug = "alpha-diamond-solitaire",
  ringSize = "5",
  quantity = 1,
  idempotencyKey = "idem_payments_000001"
) {
  const { variant } = await getVariant(slug, ringSize);
  const res = await request(app)
    .post("/api/orders")
    .send(orderPayload(variant.id, quantity, idempotencyKey))
    .expect(201);
  return {
    orderNumber: res.body.order.orderNumber as string,
    order: res.body.order,
    payment: res.body.payment as { razorpayOrderId: string; amountCents: number },
    variant,
  };
}

function verifyRequest(
  orderNumber: string,
  body: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }
) {
  return request(app).post(`/api/orders/${orderNumber}/payment/verify`).send(body);
}

function postWebhook(
  payload: unknown,
  options: { eventId?: string; signature?: string | null; secret?: string } = {}
) {
  const raw = JSON.stringify(payload);
  const signature =
    options.signature === undefined ? webhookSignature(raw, options.secret) : options.signature;
  let req = request(app)
    .post("/api/payments/razorpay/webhook")
    .set("Content-Type", "application/json");
  if (options.eventId) req = req.set("X-Razorpay-Event-Id", options.eventId);
  if (signature) req = req.set("X-Razorpay-Signature", signature);
  // Send the exact raw JSON string that was signed (supertest serializes a
  // Buffer as JSON when Content-Type is application/json).
  return req.send(raw);
}

function orderPaidEvent(razorpayOrderId: string, paymentId: string, amount: number, currency = "USD") {
  return {
    entity: "event",
    event: "order.paid",
    payload: {
      order: {
        entity: {
          id: razorpayOrderId,
          amount,
          amount_paid: amount,
          amount_due: 0,
          currency,
          status: "paid",
        },
      },
      payment: {
        entity: {
          id: paymentId,
          order_id: razorpayOrderId,
          amount,
          currency,
          status: "captured",
        },
      },
    },
  };
}

function paymentCapturedEvent(razorpayOrderId: string, paymentId: string, amount: number, currency = "USD") {
  return {
    entity: "event",
    event: "payment.captured",
    payload: {
      payment: {
        entity: {
          id: paymentId,
          order_id: razorpayOrderId,
          amount,
          currency,
          status: "captured",
          captured: true,
        },
      },
    },
  };
}

function paymentFailedEvent(razorpayOrderId: string, paymentId: string, amount: number, currency = "USD") {
  return {
    entity: "event",
    event: "payment.failed",
    payload: {
      payment: {
        entity: {
          id: paymentId,
          order_id: razorpayOrderId,
          amount,
          currency,
          status: "failed",
          error_code: "BAD_REQUEST_ERROR",
          error_description: "Payment failed",
        },
      },
    },
  };
}

describe("Razorpay payment verification, webhooks & stock reservations", () => {
  beforeAll(async () => {
    setTestPaymentEnv();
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
    vi.unstubAllGlobals();
    await disconnectTestDb();
  });

  it("verifies a valid payment signature and marks the order paid exactly once", async () => {
    const { orderNumber, payment, variant } = await createOrder();

    // Stock reserved while awaiting payment.
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(1);

    const paymentId = "pay_test_00000001";
    const signature = paymentSignature(payment.razorpayOrderId, paymentId);
    const first = await verifyRequest(orderNumber, {
      razorpay_payment_id: paymentId,
      razorpay_order_id: payment.razorpayOrderId,
      razorpay_signature: signature,
    }).expect(200);

    expect(first.body.verified).toBe(true);
    expect(first.body.alreadyVerified).toBe(false);
    expect(first.body.order.paymentStatus).toBe("PAID");
    expect(first.body.order.paidAt).toBeTruthy();
    expect(first.body.order.status).toBe("PENDING");
    expect(first.body.order).not.toHaveProperty("razorpayPaymentId");

    const stored = await prisma.order.findUniqueOrThrow({ where: { orderNumber } });
    expect(stored.paymentStatus).toBe("PAID");
    expect(stored.razorpayPaymentId).toBe(paymentId);
    expect(stored.stockReleaseAt).toBeNull();
    expect(stored.stockReleasedAt).toBeNull();
    // Paid orders keep their reserved stock.
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(1);

    const paidAt = stored.paidAt!.getTime();

    // Repeating verification is idempotent: paid only once, timestamp unchanged.
    const second = await verifyRequest(orderNumber, {
      razorpay_payment_id: paymentId,
      razorpay_order_id: payment.razorpayOrderId,
      razorpay_signature: signature,
    }).expect(200);
    expect(second.body.verified).toBe(true);
    expect(second.body.alreadyVerified).toBe(true);
    const refreshed = await prisma.order.findUniqueOrThrow({ where: { orderNumber } });
    expect(refreshed.paidAt!.getTime()).toBe(paidAt);
    expect(refreshed.razorpayPaymentId).toBe(paymentId);
  });

  it("rejects an invalid or mismatched payment signature and leaves the order awaiting payment", async () => {
    const { orderNumber, payment, variant } = await createOrder();
    const storedBefore = await prisma.order.findUniqueOrThrow({ where: { orderNumber } });

    // Random well-formed signature.
    const invalid = await verifyRequest(orderNumber, {
      razorpay_payment_id: "pay_test_attacker",
      razorpay_order_id: payment.razorpayOrderId,
      razorpay_signature: "0".repeat(64),
    }).expect(400);
    expect(invalid.body.error).toMatch(/invalid payment signature/i);

    // Signature computed with the wrong secret.
    const wrongSecret = await verifyRequest(orderNumber, {
      razorpay_payment_id: "pay_test_attacker",
      razorpay_order_id: payment.razorpayOrderId,
      razorpay_signature: paymentSignature(payment.razorpayOrderId, "pay_test_attacker", "wrong_secret"),
    }).expect(400);
    expect(wrongSecret.body.error).toMatch(/invalid payment signature/i);

    // Signature for a different Razorpay order than the server-stored one.
    const mismatched = await verifyRequest(orderNumber, {
      razorpay_payment_id: "pay_test_attacker",
      razorpay_order_id: "order_attacker_001",
      razorpay_signature: paymentSignature("order_attacker_001", "pay_test_attacker"),
    }).expect(400);
    expect(mismatched.body.error).toMatch(/does not match this order/i);

    // Malformed signature.
    await verifyRequest(orderNumber, {
      razorpay_payment_id: "pay_test_attacker",
      razorpay_order_id: payment.razorpayOrderId,
      razorpay_signature: "not-hex",
    }).expect(400);

    const after = await prisma.order.findUniqueOrThrow({ where: { orderNumber } });
    expect(after.paymentStatus).toBe("AWAITING_PAYMENT");
    expect(after.paidAt).toBeNull();
    expect(after.razorpayPaymentId).toBeNull();
    expect(after.updatedAt.getTime()).toBe(storedBefore.updatedAt.getTime());
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(1);
  });

  it("rejects a webhook whose signature is invalid", async () => {
    const { orderNumber, payment } = await createOrder();
    const event = orderPaidEvent(payment.razorpayOrderId, "pay_test_badsig", payment.amountCents);

    const badSig = await postWebhook(event, { eventId: "evt_bad_sig_1", signature: "a".repeat(64) }).expect(400);
    expect(badSig.body.error).toMatch(/invalid webhook signature/i);

    const wrongSecret = await postWebhook(event, {
      eventId: "evt_bad_sig_2",
      secret: "wrong_webhook_secret",
    }).expect(400);
    expect(wrongSecret.body.error).toMatch(/invalid webhook signature/i);

    const missingSig = await postWebhook(event, { eventId: "evt_bad_sig_3", signature: null }).expect(400);
    expect(missingSig.body.error).toMatch(/invalid webhook signature/i);

    const order = await prisma.order.findUniqueOrThrow({ where: { orderNumber } });
    expect(order.paymentStatus).toBe("AWAITING_PAYMENT");
    expect(order.paidAt).toBeNull();
    expect(await prisma.paymentWebhookEvent.count()).toBe(0);
  });

  it("rejects a signed webhook whose amount does not match the server order total (tampered amount)", async () => {
    const { orderNumber, payment } = await createOrder();
    const tampered = paymentCapturedEvent(payment.razorpayOrderId, "pay_test_tampered", 100);

    const res = await postWebhook(tampered, { eventId: "evt_tampered_amount" }).expect(400);
    expect(res.body.error).toMatch(/does not match order/i);

    const order = await prisma.order.findUniqueOrThrow({ where: { orderNumber } });
    expect(order.paymentStatus).toBe("AWAITING_PAYMENT");
    expect(order.paidAt).toBeNull();
    expect(await prisma.paymentWebhookEvent.count()).toBe(0);

    const tamperedCurrency = paymentCapturedEvent(payment.razorpayOrderId, "pay_test_tampered", payment.amountCents, "INR");
    const currencyRes = await postWebhook(tamperedCurrency, { eventId: "evt_tampered_currency" }).expect(400);
    expect(currencyRes.body.error).toMatch(/does not match order/i);
    expect((await prisma.order.findUniqueOrThrow({ where: { orderNumber } })).paymentStatus).toBe("AWAITING_PAYMENT");
  });

  it("marks an order paid via webhook when the customer closes the tab, and handles duplicate deliveries safely", async () => {
    const { orderNumber, payment, variant } = await createOrder();
    const paymentId = "pay_test_webhook_1";
    const event = orderPaidEvent(payment.razorpayOrderId, paymentId, payment.amountCents);
    const raw = JSON.stringify(event);
    const signature = webhookSignature(raw);

    // No /payment/verify call: only the webhook confirms the payment.
    const first = await postWebhook(event, { eventId: "evt_order_paid_1" }).expect(200);
    expect(first.body.received).toBe(true);
    expect(first.body.duplicate).toBeUndefined();

    const paid = await prisma.order.findUniqueOrThrow({ where: { orderNumber } });
    expect(paid.paymentStatus).toBe("PAID");
    expect(paid.paidAt).not.toBeNull();
    expect(paid.razorpayPaymentId).toBe(paymentId);
    expect(paid.stockReleaseAt).toBeNull();
    const paidAt = paid.paidAt!.getTime();
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(1);

    // Razorpay retries the exact same event: acknowledged, no side effects.
    const duplicate = await postWebhook(event, { eventId: "evt_order_paid_1" }).expect(200);
    expect(duplicate.body.duplicate).toBe(true);

    // Another different event for the same payment arrives later: still paid once.
    const captured = paymentCapturedEvent(payment.razorpayOrderId, "pay_test_webhook_1b", payment.amountCents);
    const secondEvent = await postWebhook(captured, { eventId: "evt_payment_captured_1" }).expect(200);
    expect(secondEvent.body.received).toBe(true);

    const after = await prisma.order.findUniqueOrThrow({ where: { orderNumber } });
    expect(after.paymentStatus).toBe("PAID");
    expect(after.paidAt!.getTime()).toBe(paidAt);
    expect(after.razorpayPaymentId).toBe(paymentId); // not overwritten by the later event
    expect(await prisma.paymentWebhookEvent.count()).toBe(2);
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(1);
    expect(signature).toHaveLength(64);
  });

  it("marks payment failed on payment.failed and allows a later successful verification", async () => {
    const { orderNumber, payment, variant } = await createOrder();
    const failed = paymentFailedEvent(payment.razorpayOrderId, "pay_test_failed", payment.amountCents);

    await postWebhook(failed, { eventId: "evt_payment_failed_1" }).expect(200);

    const afterFailure = await prisma.order.findUniqueOrThrow({ where: { orderNumber } });
    expect(afterFailure.paymentStatus).toBe("PAYMENT_FAILED");
    expect(afterFailure.paidAt).toBeNull();
    expect(afterFailure.stockReleasedAt).toBeNull(); // still within the 30-minute window
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(1);

    // Customer retries within the reservation window and succeeds.
    const paymentId = "pay_test_retry_ok";
    const verified = await verifyRequest(orderNumber, {
      razorpay_payment_id: paymentId,
      razorpay_order_id: payment.razorpayOrderId,
      razorpay_signature: paymentSignature(payment.razorpayOrderId, paymentId),
    }).expect(200);
    expect(verified.body.order.paymentStatus).toBe("PAID");

    // A late/duplicate payment.failed event must not overwrite PAID.
    await postWebhook(
      paymentFailedEvent(payment.razorpayOrderId, "pay_test_late_fail", payment.amountCents),
      { eventId: "evt_payment_failed_2" }
    ).expect(200);
    const finalOrder = await prisma.order.findUniqueOrThrow({ where: { orderNumber } });
    expect(finalOrder.paymentStatus).toBe("PAID");
  });

  it("a payment that never completes releases reserved stock after 30 minutes, exactly once", async () => {
    const { orderNumber, variant } = await createOrder(
      "alpha-diamond-solitaire",
      "5",
      2,
      "idem_never_paid_000001"
    );
    // All stock (2) is held by the awaiting-payment order.
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(0);

    // Simulate the 30-minute reservation window elapsing.
    await prisma.order.update({
      where: { orderNumber },
      data: { stockReleaseAt: new Date(Date.now() - 1000) },
    });

    // A read (or the background sweep) releases the expired reservation and
    // automatically cancels the unpaid order instead of leaving it pending.
    const res = await request(app).get(`/api/orders/${orderNumber}`).expect(200);
    expect(res.body.order.paymentStatus).toBe("PAYMENT_FAILED");
    expect(res.body.order.status).toBe("CANCELLED");

    const stored = await prisma.order.findUniqueOrThrow({ where: { orderNumber } });
    expect(stored.status).toBe("CANCELLED");
    expect(stored.paymentStatus).toBe("PAYMENT_FAILED");
    expect(stored.paidAt).toBeNull();
    expect(stored.stockReleasedAt).not.toBeNull();
    expect(stored.expiryCancelledAt).not.toBeNull();
    expect(stored.expiryCancelledAt!.getTime()).toBe(stored.stockReleasedAt!.getTime());
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(2);

    // Repeated sweeps never restore the stock twice.
    expect(await releaseExpiredReservations()).toBe(0);
    await request(app).get(`/api/orders/${orderNumber}`).expect(200);
    const cancelledAfterRepeat = await prisma.order.findUniqueOrThrow({ where: { orderNumber } });
    expect(cancelledAfterRepeat.expiryCancelledAt!.getTime()).toBe(stored.expiryCancelledAt!.getTime());
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(2);

    // The expired checkout cannot be reused with its old idempotency key...
    const reuse = await request(app)
      .post("/api/orders")
      .send(orderPayload(variant.id, 1, "idem_never_paid_000001"))
      .expect(409);
    expect(reuse.body.details?.reason).toBe("ORDER_EXPIRED");

    // ...but the released stock is available for a fresh checkout.
    const fresh = await request(app)
      .post("/api/orders")
      .send(orderPayload(variant.id, 1, "idem_never_paid_000002"))
      .expect(201);
    expect(fresh.body.order.totalCents).toBe(99500);
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(1);
  });

  it("does not release stock for unexpired or already-paid orders", async () => {
    const unpaid = await createOrder("gamma-ruby-band", "5", 1, "idem_unexpired_000001");
    const paid = await createOrder("beta-emerald-halo", "5", 1, "idem_paid_keep_000001");

    const paymentId = "pay_test_paid_keep";
    await verifyRequest(paid.orderNumber, {
      razorpay_payment_id: paymentId,
      razorpay_order_id: paid.payment.razorpayOrderId,
      razorpay_signature: paymentSignature(paid.payment.razorpayOrderId, paymentId),
    }).expect(200);

    expect(await releaseExpiredReservations()).toBe(0);

    const unpaidAfter = await prisma.order.findUniqueOrThrow({ where: { orderNumber: unpaid.orderNumber } });
    expect(unpaidAfter.paymentStatus).toBe("AWAITING_PAYMENT");
    expect(unpaidAfter.stockReleasedAt).toBeNull();
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: unpaid.variant.id } })).stock).toBe(4); // 5 - 1

    const paidAfter = await prisma.order.findUniqueOrThrow({ where: { orderNumber: paid.orderNumber } });
    expect(paidAfter.paymentStatus).toBe("PAID");
    expect(paidAfter.stockReleasedAt).toBeNull();
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: paid.variant.id } })).stock).toBe(0); // 1 - 1
  });

  it("re-reserves stock if a verified payment arrives after the reservation expired", async () => {
    const { orderNumber, payment, variant } = await createOrder("alpha-diamond-solitaire", "5", 1, "idem_late_pay_000001");
    await prisma.order.update({
      where: { orderNumber },
      data: { stockReleaseAt: new Date(Date.now() - 1000) },
    });
    await releaseExpiredReservations();
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(2);
    const expired = await prisma.order.findUniqueOrThrow({ where: { orderNumber } });
    expect(expired.status).toBe("CANCELLED");
    expect(expired.expiryCancelledAt).not.toBeNull();

    const paymentId = "pay_test_late_pay";
    await verifyRequest(orderNumber, {
      razorpay_payment_id: paymentId,
      razorpay_order_id: payment.razorpayOrderId,
      razorpay_signature: paymentSignature(payment.razorpayOrderId, paymentId),
    }).expect(200);

    const stored = await prisma.order.findUniqueOrThrow({ where: { orderNumber } });
    expect(stored.status).toBe("PENDING"); // expiry cancellation revived
    expect(stored.expiryCancelledAt).toBeNull();
    expect(stored.paymentStatus).toBe("PAID");
    expect(stored.stockReleasedAt).toBeNull();
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(1);
    expect(TEST_RAZORPAY_KEY_ID).toMatch(/^rzp_test_/);
    expect(TEST_RAZORPAY_WEBHOOK_SECRET.length).toBeGreaterThan(10);
  });

  it("keeps legacy Cash on Delivery orders readable", async () => {
    const { product, variant } = await getVariant("alpha-diamond-solitaire", "5");
    const legacy = await prisma.order.create({
      data: {
        orderNumber: "JER-LEGACYCOD0000000001",
        status: "PENDING",
        paymentMethod: "CASH_ON_DELIVERY",
        paymentStatus: null,
        customerName: "Legacy Buyer",
        email: "legacy@example.com",
        phone: "+15551234567",
        addressLine1: "10 Old St",
        city: "Austin",
        state: null,
        postalCode: "73301",
        country: "United States",
        subtotalCents: 99500,
        shippingCents: null,
        taxCents: null,
        totalCents: 99500,
        currency: "USD",
        idempotencyKey: "legacy_cod_order_000001",
        items: {
          create: {
            productId: product.id,
            variantId: variant.id,
            productName: product.name,
            ringSize: "5",
            unitPriceCents: 99500,
            quantity: 1,
            lineTotalCents: 99500,
          },
        },
      },
    });

    const res = await request(app).get(`/api/orders/${legacy.orderNumber}`).expect(200);
    expect(res.body.order).toMatchObject({
      orderNumber: legacy.orderNumber,
      status: "PENDING",
      paymentMethod: "CASH_ON_DELIVERY",
      paymentStatus: null,
      subtotalCents: 99500,
      shippingCents: null,
      taxCents: null,
      totalCents: 99500,
    });
    expect(res.body.order.items).toHaveLength(1);
    expect(res.body.order).not.toHaveProperty("email");
  });
});
