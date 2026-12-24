import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { promises as fs } from "fs";
import path from "path";
import { OrderEventActorType, OrderStatus, PaymentStatus } from "@prisma/client";
import {
  clearTestMailEnv,
  disconnectTestDb,
  prisma,
  resetAndSeedTestDb,
  TEST_TRACKING_LINK_SECRET,
} from "./helpers";
import { resetLoginRateLimit } from "../lib/loginRateLimit";
import { resetOrderRateLimit } from "../lib/orderRateLimit";
import { resetAdminActionRateLimit } from "../lib/adminActionRateLimit";
import { resetTrackingRateLimit } from "../lib/trackingRateLimit";
import {
  clearTestPaymentEnv,
  installMockRazorpayFetch,
  paymentSignature,
  setTestPaymentEnv,
} from "./razorpayTestUtils";
import {
  ALLOWED_FULFILLMENT_TRANSITIONS,
  FULFILLMENT_STATUSES,
  allowedFulfillmentTransitions,
  buildCarrierTrackingUrl,
  computeDispatchBy,
  isFulfillmentTransitionAllowed,
  isOrderLate,
  isPartiallyRefunded,
  isRefundDue,
} from "../lib/fulfillmentState";
import { fulfillmentTransitionSchema, recordRefundSchema } from "../routes/fulfillmentSchemas";
import {
  TRACKING_INVALID_TOKEN_ERROR,
  TRACKING_GENERIC_ERROR,
} from "../routes/tracking";
import {
  createTrackingToken,
  verifyTrackingToken,
  TRACKING_TOKEN_TTL_SECONDS,
} from "../lib/trackingToken";

type SentMessage = {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
};

const mailMock = vi.hoisted(() => {
  const sendMail = vi.fn<(message: SentMessage) => Promise<void>>();
  const createTransport = vi.fn(() => ({ sendMail }));
  return { sendMail, createTransport };
});

vi.mock("nodemailer", () => ({
  default: { createTransport: mailMock.createTransport },
}));

const ADMIN_EMAIL = "admin@example.com";
const ADMIN_PASSWORD = "TestAdminPass123!";
const ADMIN_PASSWORD_HASH = bcrypt.hashSync(ADMIN_PASSWORD, 4);
const CUSTOMER_EMAIL = "jane@example.com";

let app: import("express").Express;
let razorpay: ReturnType<typeof installMockRazorpayFetch>;

function configureMail() {
  process.env.SMTP_HOST = "smtp.test.local";
  process.env.SMTP_PORT = "2525";
  process.env.MAIL_FROM = "Jerlia <orders@jerlia.test>";
  process.env.STORE_ALERT_EMAIL = "alerts@jerlia.test";
}

async function loginAsAdmin() {
  const res = await request(app).post("/api/admin/auth/login").send({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  });
  expect(res.status).toBe(200);
  const setCookie = res.headers["set-cookie"];
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [String(setCookie)] : [];
  const raw = list.find((c) => c.startsWith("jerlia_admin_session="));
  if (!raw) throw new Error("Expected admin session cookie");
  return { cookie: raw.split(";")[0], csrfToken: res.body.csrfToken as string };
}

async function placePaidOrder(idempotencyKey: string, ringSize = "5", sizeToConfirm = false) {
  const product = await prisma.product.findUniqueOrThrow({
    where: { slug: "alpha-diamond-solitaire" },
    include: { variants: true },
  });
  const variant = product.variants.find((v) => v.ringSize === ringSize);
  if (!variant) throw new Error("Missing test variant");
  const res = await request(app)
    .post("/api/orders")
    .send({
      idempotencyKey,
      paymentMethod: "RAZORPAY",
      customer: {
        name: "Jane Buyer",
        email: CUSTOMER_EMAIL,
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
      items: [{ variantId: variant.id, quantity: 1, sizeToConfirm }],
    })
    .expect(201);
  const order = res.body.order as { orderNumber: string };
  const payment = res.body.payment as { razorpayOrderId: string; amountCents: number };
  const paymentId = `pay_test_${idempotencyKey.slice(-16)}`;
  await request(app)
    .post(`/api/orders/${order.orderNumber}/payment/verify`)
    .send({
      razorpay_payment_id: paymentId,
      razorpay_order_id: payment.razorpayOrderId,
      razorpay_signature: paymentSignature(payment.razorpayOrderId, paymentId),
    })
    .expect(200);
  const stored = await prisma.order.findUniqueOrThrow({ where: { orderNumber: order.orderNumber } });
  return {
    orderNumber: order.orderNumber,
    orderId: stored.id,
    totalCents: stored.totalCents,
    variant,
    payment,
  };
}

function transition(
  orderNumber: string,
  admin: { cookie: string; csrfToken: string },
  body: Record<string, unknown>
) {
  return request(app)
    .post(`/api/admin/orders/${orderNumber}/fulfillment`)
    .set("Cookie", admin.cookie)
    .set("X-CSRF-Token", admin.csrfToken)
    .send(body);
}

function refund(
  orderNumber: string,
  admin: { cookie: string; csrfToken: string },
  body: Record<string, unknown>
) {
  return request(app)
    .post(`/api/admin/orders/${orderNumber}/refunds`)
    .set("Cookie", admin.cookie)
    .set("X-CSRF-Token", admin.csrfToken)
    .send(body);
}

describe("fulfilment state machine table", () => {
  const expected: Record<string, string[]> = {
    PLACED: ["ACCEPTED", "ON_HOLD", "CANCELLED"],
    ACCEPTED: ["IN_PRODUCTION", "READY_TO_SHIP", "ON_HOLD", "CANCELLED"],
    IN_PRODUCTION: ["QUALITY_CHECK", "ON_HOLD", "CANCELLED"],
    QUALITY_CHECK: ["READY_TO_SHIP", "IN_PRODUCTION", "ON_HOLD"],
    READY_TO_SHIP: ["SHIPPED", "ON_HOLD", "CANCELLED"],
    SHIPPED: ["DELIVERED"],
    DELIVERED: ["RETURN_REQUESTED"],
    RETURN_REQUESTED: ["RETURNED", "DELIVERED"],
    RETURNED: ["REFUNDED"],
    CANCELLED: ["REFUNDED"],
    ON_HOLD: [],
    REFUNDED: [],
  };

  it("matches the single source-of-truth transition table", () => {
    expect(ALLOWED_FULFILLMENT_TRANSITIONS).toEqual(expected);
    expect(Object.keys(ALLOWED_FULFILLMENT_TRANSITIONS).sort()).toEqual(
      [...FULFILLMENT_STATUSES].sort()
    );
  });

  it("allows every listed transition and rejects every unlisted one", () => {
    for (const from of FULFILLMENT_STATUSES) {
      if (from === "ON_HOLD") continue; // context-dependent, covered by its own test
      for (const to of FULFILLMENT_STATUSES) {
        const listed = expected[from].includes(to);
        expect(
          isFulfillmentTransitionAllowed(from, to, { isPaid: true }),
          `${from} -> ${to}`
        ).toBe(listed);
      }
    }
  });

  it("handles ON_HOLD return-to-previous and cancellation rules", () => {
    expect(
      allowedFulfillmentTransitions("ON_HOLD", { preHoldStatus: "ACCEPTED" })
    ).toEqual(["ACCEPTED", "CANCELLED"]);
    expect(
      isFulfillmentTransitionAllowed("ON_HOLD", "ACCEPTED", { preHoldStatus: "ACCEPTED" })
    ).toBe(true);
    expect(
      isFulfillmentTransitionAllowed("ON_HOLD", "IN_PRODUCTION", { preHoldStatus: "ACCEPTED" })
    ).toBe(false);
    expect(isFulfillmentTransitionAllowed("ON_HOLD", "CANCELLED")).toBe(true);
    expect(allowedFulfillmentTransitions("ON_HOLD", {})).toEqual(["CANCELLED"]);
    expect(
      isFulfillmentTransitionAllowed("ON_HOLD", "SHIPPED", { preHoldStatus: "READY_TO_SHIP" })
    ).toBe(false);

    expect(allowedFulfillmentTransitions("CANCELLED", { isPaid: true })).toEqual(["REFUNDED"]);
    expect(allowedFulfillmentTransitions("CANCELLED", { isPaid: false })).toEqual([]);
    expect(isFulfillmentTransitionAllowed("CANCELLED", "REFUNDED", { isPaid: false })).toBe(false);
  });

  it("computes business-day dispatch deadlines and late flags", () => {
    // Friday + 1 business day = Monday.
    const friday = new Date("2026-12-18T10:00:00.000Z");
    expect(computeDispatchBy(friday, 1).toISOString()).toBe("2026-12-21T10:00:00.000Z");
    expect(computeDispatchBy(friday, 3).toISOString()).toBe("2026-12-23T10:00:00.000Z");

    const order = {
      createdAt: new Date("2026-12-18T10:00:00.000Z"),
      dispatchDays: 1,
      fulfillmentStatus: "ACCEPTED" as const,
    };
    expect(isOrderLate(order, new Date("2026-12-21T09:59:59.000Z"))).toBe(false);
    expect(isOrderLate(order, new Date("2026-12-21T10:00:01.000Z"))).toBe(true);
    expect(isOrderLate({ ...order, fulfillmentStatus: "SHIPPED" }, new Date("2027-01-01T00:00:00.000Z"))).toBe(false);
  });

  it("builds carrier tracking URLs and only accepts https URLs for Other", () => {
    expect(buildCarrierTrackingUrl("DHL Express", "ABC-12345")).toBe(
      "https://www.dhl.com/en/express/tracking.html?AWB=ABC-12345&type=express"
    );
    expect(buildCarrierTrackingUrl("UPS", "1Z999AA10123456784")).toContain("1Z999AA10123456784");
    expect(buildCarrierTrackingUrl("Other", "ABC-12345", "https://track.example.test/ABC-12345")).toBe(
      "https://track.example.test/ABC-12345"
    );
    expect(buildCarrierTrackingUrl("Other", "ABC-12345", "http://track.example.test/ABC-12345")).toBeNull();
    expect(buildCarrierTrackingUrl("Other", "ABC-12345", "not a url")).toBeNull();
  });

  it("derives refund due and partially refunded badges", () => {
    expect(
      isRefundDue({
        paymentStatus: "PAID",
        fulfillmentStatus: "CANCELLED",
        refundedCents: 0,
        totalCents: 10000,
      })
    ).toBe(true);
    expect(
      isRefundDue({
        paymentStatus: "PAID",
        fulfillmentStatus: "CANCELLED",
        refundedCents: 10000,
        totalCents: 10000,
      })
    ).toBe(false);
    expect(
      isRefundDue({
        paymentStatus: null,
        fulfillmentStatus: "CANCELLED",
        refundedCents: 0,
        totalCents: 10000,
      })
    ).toBe(false);
    expect(isPartiallyRefunded({ fulfillmentStatus: "CANCELLED", refundedCents: 1 })).toBe(true);
    expect(isPartiallyRefunded({ fulfillmentStatus: "REFUNDED", refundedCents: 1 })).toBe(false);
    expect(isPartiallyRefunded({ fulfillmentStatus: "CANCELLED", refundedCents: 0 })).toBe(false);
  });
});

describe("fulfilment Zod schemas required fields", () => {
  const base = { version: 2 };

  it("validates required step data", () => {
    expect(fulfillmentTransitionSchema.safeParse({ ...base, toStatus: "ACCEPTED" }).success).toBe(true);
    expect(fulfillmentTransitionSchema.safeParse({ ...base, toStatus: "ON_HOLD" }).success).toBe(false);
    expect(
      fulfillmentTransitionSchema.safeParse({ ...base, toStatus: "ON_HOLD", reason: "Awaiting stone" }).success
    ).toBe(true);
    expect(
      fulfillmentTransitionSchema.safeParse({ ...base, toStatus: "RETURN_REQUESTED" }).success
    ).toBe(false);
    expect(
      fulfillmentTransitionSchema.safeParse({
        ...base,
        toStatus: "RETURN_REQUESTED",
        reason: "Customer asked to return",
      }).success
    ).toBe(true);
  });

  it("requires complete shipping data and validates carrier URL rules", () => {
    expect(fulfillmentTransitionSchema.safeParse({ ...base, toStatus: "SHIPPED" }).success).toBe(false);
    expect(
      fulfillmentTransitionSchema.safeParse({
        ...base,
        toStatus: "SHIPPED",
        carrier: "DHL Express",
        trackingNumber: "abc",
      }).success
    ).toBe(false);
    expect(
      fulfillmentTransitionSchema.safeParse({
        ...base,
        toStatus: "SHIPPED",
        carrier: "DHL Express",
        trackingNumber: "ABC-12345",
      }).success
    ).toBe(true);
    expect(
      fulfillmentTransitionSchema.safeParse({
        ...base,
        toStatus: "SHIPPED",
        carrier: "Other",
        trackingNumber: "ABC-12345",
      }).success
    ).toBe(false);
    expect(
      fulfillmentTransitionSchema.safeParse({
        ...base,
        toStatus: "SHIPPED",
        carrier: "Other",
        trackingNumber: "ABC-12345",
        trackingUrl: "http://track.example.test/ABC",
      }).success
    ).toBe(false);
    expect(
      fulfillmentTransitionSchema.safeParse({
        ...base,
        toStatus: "SHIPPED",
        carrier: "Other",
        trackingNumber: "ABC-12345",
        trackingUrl: "https://track.example.test/ABC",
      }).success
    ).toBe(true);
    expect(
      fulfillmentTransitionSchema.safeParse({
        ...base,
        toStatus: "SHIPPED",
        carrier: "UPS",
        trackingNumber: "ABC-12345",
        trackingUrl: "https://track.example.test/ABC",
      }).success
    ).toBe(false);
    expect(
      fulfillmentTransitionSchema.safeParse({
        ...base,
        toStatus: "SHIPPED",
        carrier: "UPS",
        trackingNumber: "ABC-12345",
        shippedDate: "2026-12-18",
        expectedDeliveryDate: "2026-12-17",
      }).success
    ).toBe(false);
    expect(
      fulfillmentTransitionSchema.safeParse({
        ...base,
        toStatus: "ACCEPTED",
        carrier: "UPS",
      }).success
    ).toBe(false);
  });

  it("requires cancellation/refund confirmation and validates refund fields", () => {
    expect(
      fulfillmentTransitionSchema.safeParse({
        ...base,
        toStatus: "CANCELLED",
        reason: "Customer changed mind",
      }).success
    ).toBe(false);
    expect(
      fulfillmentTransitionSchema.safeParse({
        ...base,
        toStatus: "CANCELLED",
        reason: "no",
        confirmOrderNumber: "JER-ABC",
      }).success
    ).toBe(false);
    expect(
      fulfillmentTransitionSchema.safeParse({
        ...base,
        toStatus: "CANCELLED",
        reason: "Customer changed mind",
        reasonCategory: "CUSTOMER_REQUEST",
        confirmOrderNumber: "JER-ABC",
        customerNote: "x".repeat(301),
      }).success
    ).toBe(false);
    expect(
      fulfillmentTransitionSchema.safeParse({
        ...base,
        toStatus: "CANCELLED",
        reason: "Customer changed mind",
        reasonCategory: "CUSTOMER_REQUEST",
        confirmOrderNumber: "JER-ABC",
      }).success
    ).toBe(true);
    expect(
      fulfillmentTransitionSchema.safeParse({
        ...base,
        toStatus: "REFUNDED",
        confirmOrderNumber: "JER-ABC",
      }).success
    ).toBe(false);
    expect(
      fulfillmentTransitionSchema.safeParse({
        ...base,
        toStatus: "REFUNDED",
        confirmOrderNumber: "JER-ABC",
        refund: { amountCents: 0, providerReference: "rfnd_1234", note: "Full" },
      }).success
    ).toBe(false);
    expect(
      fulfillmentTransitionSchema.safeParse({
        ...base,
        toStatus: "REFUNDED",
        confirmOrderNumber: "JER-ABC",
        refund: { amountCents: 100, providerReference: "bad ref", note: "Full" },
      }).success
    ).toBe(false);
    expect(
      fulfillmentTransitionSchema.safeParse({
        ...base,
        toStatus: "REFUNDED",
        confirmOrderNumber: "JER-ABC",
        refund: { amountCents: 100, providerReference: "rfnd_1234", note: "Full" },
      }).success
    ).toBe(true);

    expect(
      recordRefundSchema.safeParse({
        version: 1,
        confirmOrderNumber: "JER-ABC",
        amountCents: 100,
        providerReference: "rfnd_1234",
        note: "Partial refund",
      }).success
    ).toBe(true);
    expect(
      recordRefundSchema.safeParse({
        version: 1,
        confirmOrderNumber: "JER-ABC",
        amountCents: 10.5,
        providerReference: "rfnd_1234",
        note: "Invalid cents",
      }).success
    ).toBe(false);
  });
});

describe("signed customer tracking tokens", () => {
  const originalSecret = process.env.TRACKING_LINK_SECRET;

  afterEach(() => {
    process.env.TRACKING_LINK_SECRET = originalSecret;
  });

  it("signs {orderId, exp} for 180 days and verifies it", () => {
    const now = new Date("2026-12-19T00:00:00.000Z");
    const token = createTrackingToken(42, now);
    const verified = verifyTrackingToken(token, now);
    expect(verified).toEqual({ orderId: 42 });
    const payload = JSON.parse(Buffer.from(token.split(".")[0], "base64url").toString("utf8"));
    expect(payload.orderId).toBe(42);
    expect(payload.exp).toBe(Math.floor(now.getTime() / 1000) + TRACKING_TOKEN_TTL_SECONDS);
    expect(payload.exp - Math.floor(now.getTime() / 1000)).toBe(180 * 24 * 60 * 60);
    expect(token).not.toContain(TEST_TRACKING_LINK_SECRET);
  });

  it("rejects tampered, malformed, wrong-secret and expired tokens", () => {
    const now = new Date("2026-12-19T00:00:00.000Z");
    const token = createTrackingToken(7, now);
    const [payload, signature] = token.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({ orderId: 8, exp: JSON.parse(Buffer.from(payload, "base64url").toString()).exp })
    ).toString("base64url");
    expect(verifyTrackingToken(`${tamperedPayload}.${signature}`, now)).toBeNull();
    expect(verifyTrackingToken(`${payload}.${signature.slice(0, -2)}xx`, now)).toBeNull();
    expect(verifyTrackingToken("not-a-token", now)).toBeNull();
    expect(verifyTrackingToken(token, new Date(now.getTime() + 181 * 24 * 60 * 60 * 1000))).toBeNull();
    const expired = createTrackingToken(7, new Date(now.getTime() - 10_000), 1);
    expect(verifyTrackingToken(expired, now)).toBeNull();

    process.env.TRACKING_LINK_SECRET = "another-secret-value-0123456789abcdef";
    expect(verifyTrackingToken(token, now)).toBeNull();

    delete process.env.TRACKING_LINK_SECRET;
    expect(verifyTrackingToken(token, now)).toBeNull();
    expect(() => createTrackingToken(1, now)).toThrow();
  });
});

describe("order fulfilment workflow API, history and tracking", () => {
  it("returns 404 for the removed legacy order status route", async () => {
    const { cookie, csrfToken } = await loginAsAdmin();
    await request(app)
      .patch("/api/admin/orders/JER-0123456789/status")
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrfToken)
      .send({ status: "CONFIRMED" })
      .expect(404);
  });

  beforeAll(async () => {
    setTestPaymentEnv();
    razorpay = installMockRazorpayFetch();
    await resetAndSeedTestDb();
    const mod = await import("../app");
    app = mod.createApp();
  });

  beforeEach(async () => {
    resetLoginRateLimit();
    resetOrderRateLimit();
    resetAdminActionRateLimit();
    resetTrackingRateLimit();
    clearTestMailEnv();
    razorpay.reset();
    await resetAndSeedTestDb();
    await prisma.adminUser.create({
      data: { email: ADMIN_EMAIL, passwordHash: ADMIN_PASSWORD_HASH },
    });
    configureMail();
    mailMock.sendMail.mockReset();
    mailMock.sendMail.mockResolvedValue(undefined);
    mailMock.createTransport.mockClear();
  });

  afterEach(() => {
    clearTestMailEnv();
    mailMock.sendMail.mockReset();
  });

  afterAll(async () => {
    clearTestMailEnv();
    clearTestPaymentEnv();
    vi.unstubAllGlobals();
    await disconnectTestDb();
  });

  it("enforces CSRF, version conflicts, allowed transitions and idempotency", async () => {
    const admin = await loginAsAdmin();
    const { orderNumber } = await placePaidOrder("idem_fulfilment_basic_01");
    mailMock.sendMail.mockClear();

    const noCsrf = await request(app)
      .post(`/api/admin/orders/${orderNumber}/fulfillment`)
      .set("Cookie", admin.cookie)
      .send({ toStatus: "ACCEPTED", version: 2 });
    expect(noCsrf.status).toBe(403);

    const stale = await transition(orderNumber, admin, { toStatus: "ACCEPTED", version: 99 });
    expect(stale.status).toBe(409);
    expect(stale.body.error).toBe("This order changed – reload");

    const accepted = await transition(orderNumber, admin, {
      toStatus: "ACCEPTED",
      version: 2,
      internalNote: "VIP customer",
      customerNote: "We are preparing your ring.",
    });
    expect(accepted.status).toBe(200);
    expect(accepted.body.idempotent).toBe(false);
    expect(accepted.body.order.fulfillmentStatus).toBe("ACCEPTED");
    expect(accepted.body.order.status).toBe("CONFIRMED");
    expect(accepted.body.order.version).toBe(3);
    expect(accepted.body.order.allowedFulfillmentTransitions).toEqual([
      "IN_PRODUCTION",
      "READY_TO_SHIP",
      "ON_HOLD",
      "CANCELLED",
    ]);
    expect(mailMock.sendMail).toHaveBeenCalledTimes(1);
    const acceptedMail = mailMock.sendMail.mock.calls[0][0];
    expect(acceptedMail.subject).toContain(orderNumber);
    expect(acceptedMail.text).toContain("We are preparing your ring.");
    expect(acceptedMail.html).toContain("/track/");

    const eventsAfterAccept = await prisma.orderEvent.findMany({ where: { orderId: accepted.body.order.id } });
    const emailsAfterAccept = await prisma.orderEmail.findMany({
      where: { order: { orderNumber } },
    });
    expect(emailsAfterAccept.filter((e) => e.type === "ORDER_ACCEPTED")).toHaveLength(1);

    // Repeating the same transition (even with the stale version) is idempotent.
    const repeat = await transition(orderNumber, admin, {
      toStatus: "ACCEPTED",
      version: 2,
      customerNote: "Should not duplicate",
    });
    expect(repeat.status).toBe(200);
    expect(repeat.body.idempotent).toBe(true);
    expect(repeat.body.order.fulfillmentStatus).toBe("ACCEPTED");
    expect(mailMock.sendMail).toHaveBeenCalledTimes(1);
    expect(await prisma.orderEvent.count({ where: { orderId: accepted.body.order.id } })).toBe(
      eventsAfterAccept.length
    );
    expect(
      await prisma.orderEmail.count({ where: { order: { orderNumber }, type: "ORDER_ACCEPTED" } })
    ).toBe(1);

    const forbidden = await transition(orderNumber, admin, {
      toStatus: "QUALITY_CHECK",
      version: 3,
    });
    expect(forbidden.status).toBe(409);

    // Shipping fields are rejected outside SHIPPED.
    const badField = await transition(orderNumber, admin, {
      toStatus: "IN_PRODUCTION",
      version: 3,
      carrier: "UPS",
    });
    expect(badField.status).toBe(400);
  });

  it("takes an order without a ring size and lets the admin fill it in once", async () => {
    const placed = await placePaidOrder("idem_no_size_1234567890", "5", true);
    const url = `/api/admin/orders/${placed.orderNumber}`;
    const itemOf = () => prisma.orderItem.findFirstOrThrow({ where: { orderId: placed.orderId } });
    const item = await itemOf();
    // Size 5 costs $5 less; without a chosen size the usual price applies.
    expect(item).toMatchObject({ ringSize: "to be confirmed", unitPriceCents: 100000 });

    const quote = await request(app)
      .post("/api/cart/quote")
      .send({ items: [{ variantId: placed.variant.id, sizeToConfirm: true }] })
      .expect(200);
    expect(quote.body.items[0]).toMatchObject({ ringSize: "to be confirmed", unitPriceCents: 100000 });

    const admin = await loginAsAdmin();
    const detail = await request(app).get(url).set("Cookie", admin.cookie).expect(200);
    const variants = detail.body.order.items[0].product.variants as {
      id: number;
      ringSize: string;
      stock: number;
    }[];
    const other = variants.find((v) => v.ringSize !== "5" && v.stock > 0)!;
    const setSize = (body: object, csrf = admin.csrfToken) =>
      request(app)
        .post(`${url}/items/${item.id}/size`)
        .set("Cookie", admin.cookie)
        .set("X-CSRF-Token", csrf)
        .send(body);
    let version = detail.body.order.version as number;

    // It cannot ship before it has a size.
    for (const toStatus of ["ACCEPTED", "READY_TO_SHIP"]) {
      const moved = await transition(placed.orderNumber, admin, { toStatus, version }).expect(200);
      version = moved.body.order.version;
    }
    const shipping = { toStatus: "SHIPPED", carrier: "FedEx", trackingNumber: "TRACK12345" };
    await transition(placed.orderNumber, admin, { ...shipping, version }).expect(409);

    await request(app).post(`${url}/items/${item.id}/size`).send({ variantId: other.id, version }).expect(401);
    await setSize({ variantId: other.id, version }, "wrong").expect(403);
    await setSize({ version }).expect(400);
    await setSize({ variantId: other.id, version: version + 1 }).expect(409);
    const foreign = await prisma.productVariant.findFirstOrThrow({
      where: { productId: { not: item.productId } },
    });
    await setSize({ variantId: foreign.id, version }).expect(400);

    const stockOf = async (id: number) =>
      (await prisma.productVariant.findUniqueOrThrow({ where: { id } })).stock;
    const heldBefore = await stockOf(placed.variant.id);
    const saved = await setSize({ variantId: other.id, version }).expect(200);
    expect(saved.body.order.items[0].ringSize).toBe(other.ringSize);
    expect(await itemOf()).toMatchObject({ variantId: other.id, unitPriceCents: 100000 });
    expect(await stockOf(placed.variant.id)).toBe(heldBefore + 1);
    expect(await stockOf(other.id)).toBe(other.stock - 1);

    version = saved.body.order.version;
    await setSize({ variantId: other.id, version }).expect(409);
    await transition(placed.orderNumber, admin, { ...shipping, version }).expect(200);
  });

  it("shows only allowed next steps and completes the full fulfilment path", async () => {
    const admin = await loginAsAdmin();
    const { orderNumber } = await placePaidOrder("idem_fulfilment_path_01");
    await transition(orderNumber, admin, { toStatus: "ACCEPTED", version: 2 }).expect(200);
    await transition(orderNumber, admin, { toStatus: "IN_PRODUCTION", version: 3 }).expect(200);
    await transition(orderNumber, admin, { toStatus: "QUALITY_CHECK", version: 4 }).expect(200);
    // Rework path back to IN_PRODUCTION.
    const rework = await transition(orderNumber, admin, { toStatus: "IN_PRODUCTION", version: 5 }).expect(200);
    expect(rework.body.order.fulfillmentStatus).toBe("IN_PRODUCTION");
    await transition(orderNumber, admin, { toStatus: "QUALITY_CHECK", version: 6 }).expect(200);
    await transition(orderNumber, admin, { toStatus: "READY_TO_SHIP", version: 7 }).expect(200);
    mailMock.sendMail.mockClear();

    const missingTracking = await transition(orderNumber, admin, { toStatus: "SHIPPED", version: 8 });
    expect(missingTracking.status).toBe(400);

    const otherBadUrl = await transition(orderNumber, admin, {
      toStatus: "SHIPPED",
      version: 8,
      carrier: "Other",
      trackingNumber: "TRK-12345",
      trackingUrl: "http://example.test/track",
    });
    expect(otherBadUrl.status).toBe(400);

    const shipped = await transition(orderNumber, admin, {
      toStatus: "SHIPPED",
      version: 8,
      carrier: "DHL Express",
      trackingNumber: "DHL-123456",
      shippedDate: "2026-12-18",
      expectedDeliveryDate: "2026-12-24",
      customerNote: "On its way <script>alert(1)</script>",
    });
    expect(shipped.status).toBe(200);
    expect(shipped.body.order.trackingUrl).toBe(
      "https://www.dhl.com/en/express/tracking.html?AWB=DHL-123456&type=express"
    );
    expect(shipped.body.order.expectedDeliveryDate.slice(0, 10)).toBe("2026-12-24");
    expect(shipped.body.order.status).toBe("SHIPPED");

    const shippedEvent = await prisma.orderEvent.findFirstOrThrow({
      where: { orderId: shipped.body.order.id, type: "TRACKING_UPDATED" },
    });
    expect(shippedEvent.metadata).toMatchObject({
      carrier: "DHL Express",
      trackingNumber: "DHL-123456",
    });

    expect(mailMock.sendMail).toHaveBeenCalledTimes(1);
    const shippedMail = mailMock.sendMail.mock.calls[0][0];
    expect(shippedMail.subject).toContain("shipped");
    expect(shippedMail.text).toContain("Carrier: DHL Express");
    expect(shippedMail.text).toContain("Tracking number: DHL-123456");
    expect(shippedMail.html).toContain("https://www.dhl.com/en/express/tracking.html");
    expect(shippedMail.html).toContain("Track shipment");
    expect(shippedMail.html).not.toContain("<script>alert(1)</script>");
    expect(shippedMail.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");

    // Shipping cannot be repeated after moving on; DELIVERED must come next.
    const cannotRearmShip = await transition(orderNumber, admin, {
      toStatus: "SHIPPED",
      version: 9,
      carrier: "DHL Express",
      trackingNumber: "DHL-123456",
      shippedDate: "2026-12-18",
      expectedDeliveryDate: "2026-12-24",
    });
    expect(cannotRearmShip.status).toBe(200);
    expect(cannotRearmShip.body.idempotent).toBe(true);

    const delivered = await transition(orderNumber, admin, {
      toStatus: "DELIVERED",
      version: 9,
      notifyCustomer: true,
    }).expect(200);
    expect(delivered.body.order.fulfillmentStatus).toBe("DELIVERED");
    expect(mailMock.sendMail).toHaveBeenCalledTimes(2);
    expect(mailMock.sendMail.mock.calls[1][0].subject).toContain("delivered");

    const returnRequested = await transition(orderNumber, admin, {
      toStatus: "RETURN_REQUESTED",
      version: 10,
      reason: "Customer requested a return",
    }).expect(200);
    expect(returnRequested.body.order.fulfillmentStatus).toBe("RETURN_REQUESTED");

    const withdrawn = await transition(orderNumber, admin, {
      toStatus: "DELIVERED",
      version: 11,
      reason: undefined,
    }).expect(200);
    expect(withdrawn.body.order.fulfillmentStatus).toBe("DELIVERED");
  });

  it("requires order-number confirmation, releases stock once and records partial/full refunds", async () => {
    const admin = await loginAsAdmin();
    const { orderNumber, orderId, totalCents, variant, payment } = await placePaidOrder(
      "idem_fulfilment_cancel_01"
    );
    const stockAfterPaid = (
      await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })
    ).stock;
    expect(stockAfterPaid).toBe(1);
    mailMock.sendMail.mockClear();

    const wrongConfirm = await transition(orderNumber, admin, {
      toStatus: "CANCELLED",
      version: 2,
      reason: "Customer changed their mind",
      confirmOrderNumber: "JER-WRONG",
    });
    expect(wrongConfirm.status).toBe(400);
    expect(
      (await prisma.order.findUniqueOrThrow({ where: { id: orderId } })).fulfillmentStatus
    ).toBe("PLACED");

    const cancelled = await transition(orderNumber, admin, {
      toStatus: "CANCELLED",
      version: 2,
      reason: "Customer changed their mind",
      reasonCategory: "CUSTOMER_REQUEST",
      confirmOrderNumber: orderNumber,
      internalNote: "Refund to be processed in Razorpay",
      customerNote: "Cancelled at your request.",
    });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.order.fulfillmentStatus).toBe("CANCELLED");
    expect(cancelled.body.order.refundDue).toBe(true);
    expect(cancelled.body.order.cancellationReason).toBe("Customer changed their mind");
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(
      stockAfterPaid + 1
    );

    const cancelEmail = mailMock.sendMail.mock.calls[0][0];
    expect(cancelEmail.subject).toContain("cancelled");
    expect(cancelEmail.text).toContain("Reason: Cancelled at your request.");
    expect(cancelEmail.text).not.toContain("Refund to be processed in Razorpay");
    expect(cancelEmail.text.toLowerCase()).toContain("refund will follow");
    expect(cancelEmail.text).not.toContain("Customer changed their mind");

    // Repeating cancellation must not restore stock again, add events or resend email.
    const eventsAfterCancel = await prisma.orderEvent.count({ where: { orderId } });
    const emailsAfterCancel = await prisma.orderEmail.count({
      where: { order: { orderNumber }, type: "ORDER_CANCELLED" },
    });
    const repeatedCancel = await transition(orderNumber, admin, {
      toStatus: "CANCELLED",
      version: 2,
      reason: "Customer changed their mind",
      confirmOrderNumber: orderNumber,
    });
    expect(repeatedCancel.status).toBe(200);
    expect(repeatedCancel.body.idempotent).toBe(true);
    expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(
      stockAfterPaid + 1
    );
    expect(await prisma.orderEvent.count({ where: { orderId } })).toBe(eventsAfterCancel);
    expect(
      await prisma.orderEmail.count({ where: { order: { orderNumber }, type: "ORDER_CANCELLED" } })
    ).toBe(emailsAfterCancel);

    // Refund confirmation is required and must match.
    const refundWrongConfirm = await refund(orderNumber, admin, {
      version: 3,
      confirmOrderNumber: "JER-WRONG",
      amountCents: 1000,
      providerReference: "rfnd_partial_01",
      note: "Partial refund",
    });
    expect(refundWrongConfirm.status).toBe(400);

    const partialAmount = Math.min(1000, totalCents - 100);
    const partial = await refund(orderNumber, admin, {
      version: 3,
      confirmOrderNumber: orderNumber,
      amountCents: partialAmount,
      providerReference: "rfnd_partial_01",
      note: "First partial refund",
      customerNote: "First refund is on its way.",
    });
    expect(partial.status).toBe(200);
    expect(partial.body.order.fulfillmentStatus).toBe("CANCELLED");
    expect(partial.body.order.partiallyRefunded).toBe(true);
    expect(partial.body.order.refundDue).toBe(true);
    expect(partial.body.order.refundedCents).toBe(partialAmount);
    expect(partial.body.order.version).toBe(4);
    expect(partial.body.order.refunds).toHaveLength(1);
    const partialEmail = mailMock.sendMail.mock.calls[1][0];
    expect(partialEmail.subject).toContain("Refund recorded");
    expect(partialEmail.text).toContain("First refund is on its way.");
    expect(partialEmail.text).toMatch(/\$\d/);

    const repeatRefund = await refund(orderNumber, admin, {
      version: 3,
      confirmOrderNumber: orderNumber,
      amountCents: partialAmount,
      providerReference: "rfnd_partial_01",
      note: "First partial refund",
    });
    expect(repeatRefund.status).toBe(200);
    expect(repeatRefund.body.idempotent).toBe(true);
    expect(mailMock.sendMail).toHaveBeenCalledTimes(2);

    const sameRefDifferentAmount = await refund(orderNumber, admin, {
      version: 4,
      confirmOrderNumber: orderNumber,
      amountCents: partialAmount - 1,
      providerReference: "rfnd_partial_01",
      note: "Trying to change amount",
    });
    expect(sameRefDifferentAmount.status).toBe(409);

    const excess = await refund(orderNumber, admin, {
      version: 4,
      confirmOrderNumber: orderNumber,
      amountCents: totalCents - partialAmount + 1,
      providerReference: "rfnd_excess_01",
      note: "Too much",
    });
    expect(excess.status).toBe(400);

    const remaining = totalCents - partialAmount;
    const full = await refund(orderNumber, admin, {
      version: 4,
      confirmOrderNumber: orderNumber,
      amountCents: remaining,
      providerReference: "rfnd_final_01",
      note: "Final refund",
    });
    expect(full.status).toBe(200);
    expect(full.body.order.fulfillmentStatus).toBe("REFUNDED");
    expect(full.body.order.refundDue).toBe(false);
    expect(full.body.order.partiallyRefunded).toBe(false);
    expect(full.body.order.refundedCents).toBe(totalCents);
    expect(full.body.order.refunds).toHaveLength(2);
    expect(full.body.order.version).toBe(5);
    expect(mailMock.sendMail).toHaveBeenCalledTimes(3);

    const extra = await refund(orderNumber, admin, {
      version: 5,
      confirmOrderNumber: orderNumber,
      amountCents: 1,
      providerReference: "rfnd_extra_01",
      note: "One too many",
    });
    expect(extra.status).toBe(409);

    // History includes the payment, cancellation, both refunds and final status change.
    const events = await prisma.orderEvent.findMany({
      where: { orderId },
      orderBy: { id: "asc" },
    });
    expect(events.map((e) => e.type)).toEqual([
      "PAYMENT_VERIFIED",
      "EMAIL_SENT",
      "EMAIL_SENT",
      "STATUS_CHANGE",
      "EMAIL_SENT",
      "REFUND_RECORDED",
      "EMAIL_SENT",
      "REFUND_RECORDED",
      "STATUS_CHANGE",
      "EMAIL_SENT",
    ]);
    expect(payment.amountCents).toBeGreaterThan(0);
  });

  it("records a full refund through the REFUNDED transition and rejects unpaid cancellations", async () => {
    const admin = await loginAsAdmin();
    const { orderNumber, totalCents } = await placePaidOrder("idem_fulfilment_refund_01");
    await transition(orderNumber, admin, {
      toStatus: "CANCELLED",
      version: 2,
      reason: "Item cannot be made",
      confirmOrderNumber: orderNumber,
    }).expect(200);

    const refunded = await transition(orderNumber, admin, {
      toStatus: "REFUNDED",
      version: 3,
      confirmOrderNumber: orderNumber,
      notifyCustomer: false,
      refund: {
        amountCents: totalCents,
        providerReference: "rfnd_full_01",
        note: "Refunded via Razorpay dashboard",
      },
    });
    expect(refunded.status).toBe(200);
    expect(refunded.body.order.fulfillmentStatus).toBe("REFUNDED");
    expect(refunded.body.order.refundDue).toBe(false);
    expect(
      await prisma.orderEmail.count({ where: { order: { orderNumber }, type: "REFUND_RECORDED" } })
    ).toBe(0);

    const repeat = await transition(orderNumber, admin, {
      toStatus: "REFUNDED",
      version: 3,
      confirmOrderNumber: orderNumber,
      refund: {
        amountCents: totalCents,
        providerReference: "rfnd_full_01",
        note: "Refunded via Razorpay dashboard",
      },
    });
    expect(repeat.status).toBe(200);
    expect(repeat.body.idempotent).toBe(true);

    // A paid order can return and be refunded from RETURNED.
    const second = await placePaidOrder("idem_fulfilment_return_01");
    await transition(second.orderNumber, admin, { toStatus: "ACCEPTED", version: 2 }).expect(200);
    await transition(second.orderNumber, admin, { toStatus: "READY_TO_SHIP", version: 3 }).expect(200);
    await transition(second.orderNumber, admin, {
      toStatus: "SHIPPED",
      version: 4,
      carrier: "Other",
      trackingNumber: "CUSTOM-12345",
      trackingUrl: "https://track.example.test/CUSTOM-12345",
    }).expect(200);
    await transition(second.orderNumber, admin, { toStatus: "DELIVERED", version: 5 }).expect(200);
    await transition(second.orderNumber, admin, {
      toStatus: "RETURN_REQUESTED",
      version: 6,
      reason: "Ring does not fit",
    }).expect(200);
    await transition(second.orderNumber, admin, {
      toStatus: "RETURNED",
      version: 7,
    }).expect(200);
    const returnedRefund = await transition(second.orderNumber, admin, {
      toStatus: "REFUNDED",
      version: 8,
      confirmOrderNumber: second.orderNumber,
      refund: {
        amountCents: second.totalCents,
        providerReference: "rfnd_return_01",
        note: "Returned item refunded",
      },
    });
    expect(returnedRefund.status).toBe(200);
    expect(returnedRefund.body.order.fulfillmentStatus).toBe("REFUNDED");

    // CANCELLED → REFUNDED is refused when the cancelled order was never paid.
    const unpaid = await prisma.order.create({
      data: {
        orderNumber: "JER-UNPAIDCANCEL000001",
        status: "CANCELLED",
        paymentStatus: "PAYMENT_FAILED",
        fulfillmentStatus: "CANCELLED",
        customerName: "Unpaid Buyer",
        email: "unpaid@example.com",
        phone: "+15550002222",
        addressLine1: "1 Test St",
        city: "New York",
        state: "NY",
        postalCode: "10001",
        country: "United States",
        subtotalCents: 1000,
        totalCents: 1000,
        idempotencyKey: "idem_unpaid_cancel_01",
      },
    });
    const unpaidRefund = await refund(unpaid.orderNumber, admin, {
      version: 1,
      confirmOrderNumber: unpaid.orderNumber,
      amountCents: 1000,
      providerReference: "rfnd_unpaid_01",
      note: "Should be refused",
    });
    expect(unpaidRefund.status).toBe(409);
  });

  it("keeps email failures from blocking transitions and records retryable failures", async () => {
    const admin = await loginAsAdmin();
    const { orderNumber, orderId } = await placePaidOrder("idem_fulfilment_emailfail_01");
    mailMock.sendMail.mockClear();
    mailMock.sendMail.mockRejectedValueOnce(
      Object.assign(new Error("550 mailbox unavailable"), { code: "EENVELOPE" })
    );

    const accepted = await transition(orderNumber, admin, {
      toStatus: "ACCEPTED",
      version: 2,
    });
    expect(accepted.status).toBe(200);
    expect(accepted.body.order.fulfillmentStatus).toBe("ACCEPTED");

    const failedEmail = await prisma.orderEmail.findFirstOrThrow({
      where: { orderId, type: "ORDER_ACCEPTED" },
    });
    expect(failedEmail.status).toBe("FAILED");
    expect(failedEmail.lastError).toBe("SMTP delivery failed (EENVELOPE)");
    const failureEvent = await prisma.orderEvent.findFirst({
      where: { orderId, type: "EMAIL_FAILED" },
    });
    expect(failureEvent).not.toBeNull();
    expect(JSON.stringify(failureEvent?.metadata)).not.toContain(CUSTOMER_EMAIL);

    mailMock.sendMail.mockResolvedValue(undefined);
    await request(app)
      .post(`/api/admin/orders/${orderNumber}/emails/${failedEmail.id}/retry`)
      .set("Cookie", admin.cookie)
      .set("X-CSRF-Token", admin.csrfToken)
      .expect(200);
    const retried = await prisma.orderEmail.findUniqueOrThrow({ where: { id: failedEmail.id } });
    expect(retried.status).toBe("SENT");
    expect(
      await prisma.orderEvent.count({ where: { orderId, type: "EMAIL_SENT" } })
    ).toBeGreaterThanOrEqual(2);

    // Notify-off skips email entirely but still transitions.
    const second = await placePaidOrder("idem_fulfilment_emailoff_01");
    mailMock.sendMail.mockClear();
    await transition(second.orderNumber, admin, {
      toStatus: "ACCEPTED",
      version: 2,
      notifyCustomer: false,
    }).expect(200);
    expect(mailMock.sendMail).not.toHaveBeenCalled();
    expect(
      await prisma.orderEmail.count({ where: { order: { orderNumber: second.orderNumber }, type: "ORDER_ACCEPTED" } })
    ).toBe(0);
  });

  it("makes OrderEvent append-only via database trigger", async () => {
    const { orderId } = await placePaidOrder("idem_fulfilment_trigger_01");
    const event = await prisma.orderEvent.findFirstOrThrow({ where: { orderId } });
    await expect(
      prisma.orderEvent.update({ where: { id: event.id }, data: { internalNote: "tampered" } })
    ).rejects.toThrow();
    await expect(prisma.orderEvent.delete({ where: { id: event.id } })).rejects.toThrow();
    await expect(
      prisma.$executeRawUnsafe(`UPDATE "OrderEvent" SET "internalNote" = 'raw tamper' WHERE "id" = ${event.id}`)
    ).rejects.toThrow();
    await expect(
      prisma.$executeRawUnsafe(`DELETE FROM "OrderEvent" WHERE "id" = ${event.id}`)
    ).rejects.toThrow();
    const unchanged = await prisma.orderEvent.findUniqueOrThrow({ where: { id: event.id } });
    expect(unchanged.internalNote).toBeNull();
  });

  it("exposes status counts and dashboard tiles, filters late and refund-due orders", async () => {
    const admin = await loginAsAdmin();
    const first = await placePaidOrder("idem_fulfilment_dash_01");
    const second = await placePaidOrder("idem_fulfilment_dash_02");
    const third = await placePaidOrder("idem_fulfilment_dash_03", "6");

    // Make the second order late by aging it (placed 10 days ago, 3 dispatch days).
    await prisma.order.update({
      where: { id: second.orderId },
      data: { createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000) },
    });

    await transition(first.orderNumber, admin, { toStatus: "ACCEPTED", version: 2 }).expect(200);
    await transition(first.orderNumber, admin, { toStatus: "IN_PRODUCTION", version: 3 }).expect(200);
    await transition(second.orderNumber, admin, { toStatus: "ACCEPTED", version: 2 }).expect(200);
    await transition(second.orderNumber, admin, { toStatus: "READY_TO_SHIP", version: 3 }).expect(200);
    await transition(third.orderNumber, admin, {
      toStatus: "CANCELLED",
      version: 2,
      reason: "Out of stock after payment",
      confirmOrderNumber: third.orderNumber,
    }).expect(200);

    const dashboard = await request(app)
      .get("/api/admin/orders/dashboard")
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(dashboard.body.inProduction).toBe(1);
    expect(dashboard.body.toAccept).toBe(0);
    expect(dashboard.body.readyToShip).toBe(1);
    expect(dashboard.body.late).toBe(1);
    expect(dashboard.body.refundDue).toBe(1);
    expect(dashboard.body.counts.CANCELLED).toBe(1);

    const list = await request(app)
      .get("/api/admin/orders")
      .query({ limit: "50" })
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(list.body.counts.CANCELLED).toBe(1);
    const firstRow = list.body.items.find((o: { orderNumber: string }) => o.orderNumber === first.orderNumber);
    expect(firstRow.fulfillmentStatus).toBe("IN_PRODUCTION");
    expect(firstRow.dispatchBy).toBeTruthy();
    expect(firstRow.isLate).toBe(false);

    const late = await request(app)
      .get("/api/admin/orders")
      .query({ filter: "LATE" })
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(late.body.total).toBe(1);
    expect(late.body.items[0].orderNumber).toBe(second.orderNumber);
    expect(late.body.items[0].isLate).toBe(true);

    const refundDue = await request(app)
      .get("/api/admin/orders")
      .query({ filter: "REFUND_DUE" })
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(refundDue.body.total).toBe(1);
    expect(refundDue.body.items[0].refundDue).toBe(true);

    const detail = await request(app)
      .get(`/api/admin/orders/${first.orderNumber}`)
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(detail.body.order.allowedFulfillmentTransitions).toEqual([
      "QUALITY_CHECK",
      "ON_HOLD",
      "CANCELLED",
    ]);
    expect(Array.isArray(detail.body.order.events)).toBe(true);
    expect(detail.body.order.events.length).toBeGreaterThan(0);
  });

  it("rate-limits admin fulfilment actions to 60 per 10 minutes per admin", async () => {
    const admin = await loginAsAdmin();
    const { orderNumber } = await placePaidOrder("idem_fulfilment_ratelimit_01");
    await transition(orderNumber, admin, { toStatus: "ACCEPTED", version: 2 }).expect(200);
    for (let i = 1; i < 60; i += 1) {
      await transition(orderNumber, admin, { toStatus: "ACCEPTED", version: 2 }).expect(200);
    }
    const blocked = await transition(orderNumber, admin, { toStatus: "ACCEPTED", version: 2 });
    expect(blocked.status).toBe(429);
    expect(blocked.headers["retry-after"]).toBeTruthy();
  });

  it("tracks orders with generic lookup errors, rate limits, no-store and zero PII", async () => {
    const { orderNumber, orderId } = await placePaidOrder("idem_fulfilment_track_01");
    const now = new Date();
    await prisma.order.update({
      where: { id: orderId },
      data: {
        fulfillmentStatus: "SHIPPED",
        carrier: "UPS",
        trackingNumber: "1Z999AA10123456784",
        trackingUrl: "https://www.ups.com/track?tracknum=1Z999AA10123456784",
        shippedAt: now,
        expectedDeliveryDate: new Date("2026-12-30T00:00:00.000Z"),
        events: {
          create: {
            type: "STATUS_CHANGE",
            fromStatus: "READY_TO_SHIP",
            toStatus: "SHIPPED",
            actorType: "ADMIN",
            actorAdminId: 1,
            internalNote: "Secret internal admin note",
            customerNote: "Your parcel is with UPS.",
            metadata: { carrier: "UPS", trackingNumber: "1Z999AA10123456784" },
          },
        },
      },
    });

    const ok = await request(app)
      .post("/api/track/lookup")
      .send({ orderNumber, email: CUSTOMER_EMAIL.toUpperCase() })
      .expect(200);
    expect(ok.headers["cache-control"]).toBe("no-store");
    expect(ok.body.order.orderNumber).toBe(orderNumber);
    expect(ok.body.order.currentStatus).toBe("SHIPPED");
    expect(ok.body.order.items[0].productName).toBe("Alpha Diamond Solitaire");
    expect(ok.body.order.items[0].imageUrl).toContain("/images/rings/");
    expect(ok.body.order.tracking).toMatchObject({
      carrier: "UPS",
      trackingNumber: "1Z999AA10123456784",
      trackingUrl: "https://www.ups.com/track?tracknum=1Z999AA10123456784",
    });
    expect(ok.body.order.timeline.at(-1)).toMatchObject({
      status: "SHIPPED",
      note: "Your parcel is with UPS.",
    });
    const serialized = JSON.stringify(ok.body);
    expect(serialized).not.toContain(CUSTOMER_EMAIL);
    expect(serialized).not.toContain("+15550001111");
    expect(serialized).not.toContain("123 Main St");
    expect(serialized).not.toContain("Jane Buyer");
    expect(serialized).not.toContain("Secret internal admin note");
    expect(serialized).not.toContain("razorpay");
    expect(serialized).not.toContain("paymentStatus");
    expect(serialized).not.toContain("admin@example.com");

    resetTrackingRateLimit();
    const wrongEmail = await request(app)
      .post("/api/track/lookup")
      .send({ orderNumber, email: "wrong@example.com" });
    const unknownOrder = await request(app)
      .post("/api/track/lookup")
      .send({ orderNumber: "JER-AAAAAAAAAAAAAAAAAAAA", email: CUSTOMER_EMAIL });
    expect(wrongEmail.status).toBe(404);
    expect(unknownOrder.status).toBe(404);
    expect(wrongEmail.body).toEqual(unknownOrder.body);
    expect(wrongEmail.body.error).toBe(TRACKING_GENERIC_ERROR);
    expect(wrongEmail.headers["cache-control"]).toBe("no-store");

    // Signed token route returns the same safe payload.
    const token = createTrackingToken(orderId);
    const tokenRes = await request(app).get(`/api/track/${token}`).expect(200);
    expect(tokenRes.headers["cache-control"]).toBe("no-store");
    expect(tokenRes.body.order.orderNumber).toBe(orderNumber);
    expect(JSON.stringify(tokenRes.body)).not.toContain(CUSTOMER_EMAIL);

    const tampered = `${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}`;
    const tamperedRes = await request(app).get(`/api/track/${tampered}`);
    expect(tamperedRes.status).toBe(401);
    expect(tamperedRes.body.error).toBe(TRACKING_INVALID_TOKEN_ERROR);
    expect(tamperedRes.headers["cache-control"]).toBe("no-store");

    const expired = createTrackingToken(orderId, new Date(Date.now() - 10_000), 1);
    const expiredRes = await request(app).get(`/api/track/${expired}`);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error).toBe(TRACKING_INVALID_TOKEN_ERROR);

    // Per-order limit: 5 attempts / 15 min.
    resetTrackingRateLimit();
    for (let i = 0; i < 5; i += 1) {
      await request(app)
        .post("/api/track/lookup")
        .send({ orderNumber, email: "wrong@example.com" })
        .expect(404);
    }
    const orderBlocked = await request(app)
      .post("/api/track/lookup")
      .send({ orderNumber, email: CUSTOMER_EMAIL })
      .expect(429);
    expect(orderBlocked.headers["retry-after"]).toBeTruthy();

    // Per-IP limit: 10 attempts / 15 min across different order numbers.
    resetTrackingRateLimit();
    for (let i = 0; i < 10; i += 1) {
      await request(app)
        .post("/api/track/lookup")
        .send({ orderNumber: `JER-${String(i).padStart(20, "0")}`, email: CUSTOMER_EMAIL })
        .expect(404);
    }
    await request(app)
      .post("/api/track/lookup")
      .send({ orderNumber: "JER-99999999999999999999", email: CUSTOMER_EMAIL })
      .expect(429);
  });

  it("backfills legacy paid, shipped, delivered and cancelled orders idempotently", async () => {
    const migrationSql = await fs.readFile(
      path.join(
        process.cwd(),
        "prisma/migrations/20261219170000_add_order_fulfillment_workflow/migration.sql"
      ),
      "utf8"
    );
    const start = migrationSql.indexOf("-- Keep the order's dispatch SLA");
    const end = migrationSql.indexOf("-- Append-only guarantee");
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const section = migrationSql.slice(start, end);
    const statements = section
      .split(/;\s*(?:\r?\n|$)/)
      .map((statement) => statement.trim())
      .filter((statement) => statement.length > 0 && (statement.includes("INSERT") || statement.includes("UPDATE")));

    const base = {
      customerName: "Legacy Buyer",
      email: "legacy@example.com",
      phone: "+15550003333",
      addressLine1: "1 Legacy St",
      city: "New York",
      state: "NY",
      postalCode: "10001",
      country: "United States",
      subtotalCents: 10000,
      totalCents: 10000,
    } as const;

    const cases: Array<{
      key: string;
      status: OrderStatus;
      paymentStatus: PaymentStatus;
      expectedFulfillment: string | null;
      expectedTypes: string[];
    }> = [
      { key: "pending", status: "PENDING", paymentStatus: "PAID", expectedFulfillment: "PLACED", expectedTypes: ["PAYMENT_VERIFIED"] },
      { key: "confirmed", status: "CONFIRMED", paymentStatus: "PAID", expectedFulfillment: "ACCEPTED", expectedTypes: ["PAYMENT_VERIFIED", "STATUS_CHANGE"] },
      { key: "shipped", status: "SHIPPED", paymentStatus: "PAID", expectedFulfillment: "SHIPPED", expectedTypes: ["PAYMENT_VERIFIED", "STATUS_CHANGE"] },
      { key: "delivered", status: "DELIVERED", paymentStatus: "PAID", expectedFulfillment: "DELIVERED", expectedTypes: ["PAYMENT_VERIFIED", "STATUS_CHANGE", "STATUS_CHANGE"] },
      { key: "cancelled_paid", status: "CANCELLED", paymentStatus: "PAID", expectedFulfillment: "CANCELLED", expectedTypes: ["PAYMENT_VERIFIED", "STATUS_CHANGE"] },
      { key: "cancelled_unpaid", status: "CANCELLED", paymentStatus: "PAYMENT_FAILED", expectedFulfillment: null, expectedTypes: ["AUTO_CANCELLED"] },
    ];

    const orders = new Map<string, number>();
    for (const [index, entry] of cases.entries()) {
      const created = await prisma.order.create({
        data: {
          ...base,
          orderNumber: `JER-BACKFILL${String(index).padStart(10, "0")}`,
          idempotencyKey: `idem_backfill_${entry.key}`,
          status: entry.status,
          paymentStatus: entry.paymentStatus,
          fulfillmentStatus: null,
          paidAt: entry.paymentStatus === "PAID" ? new Date("2026-10-01T00:00:00Z") : null,
          shippedAt: entry.status === "SHIPPED" || entry.status === "DELIVERED" ? new Date("2026-10-02T00:00:00Z") : null,
        },
      });
      orders.set(entry.key, created.id);
    }

    for (const statement of statements) {
      await prisma.$executeRawUnsafe(statement);
    }

    for (const entry of cases) {
      const orderId = orders.get(entry.key)!;
      const stored = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
      expect(stored.fulfillmentStatus, entry.key).toBe(entry.expectedFulfillment);
      const events = await prisma.orderEvent.findMany({
        where: { orderId },
        orderBy: { id: "asc" },
      });
      expect(events.map((event) => event.type).sort(), entry.key).toEqual([...entry.expectedTypes].sort());
      for (const event of events) {
        expect(event.actorType).toBe(OrderEventActorType.SYSTEM);
        expect(event.actorAdminId).toBeNull();
      }
      if (entry.key === "shipped" || entry.key === "delivered") {
        expect(events.some((event) => event.toStatus === "SHIPPED")).toBe(true);
      }
      if (entry.key === "cancelled_paid") {
        expect(events.some((event) => event.type === "STATUS_CHANGE" && event.toStatus === "CANCELLED")).toBe(true);
      }
    }

    const countsAfterFirst = await prisma.orderEvent.groupBy({
      by: ["orderId"],
      _count: { _all: true },
    });
    for (const statement of statements) {
      await prisma.$executeRawUnsafe(statement);
    }
    const countsAfterSecond = await prisma.orderEvent.groupBy({
      by: ["orderId"],
      _count: { _all: true },
    });
    expect(countsAfterSecond).toEqual(countsAfterFirst);
  });

  it("rejects malformed admin and tracking payloads and logs no PII", async () => {
    const consoleSpies = (["log", "info", "warn", "error", "debug"] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => {})
    );
    try {
      const admin = await loginAsAdmin();
      const { orderNumber } = await placePaidOrder("idem_fulfilment_validation_01");
      const bad = await transition(orderNumber, admin, { toStatus: "NOT_A_STATUS", version: 2 });
      expect(bad.status).toBe(400);
      const badTrack = await request(app)
        .post("/api/track/lookup")
        .send({ orderNumber: "bad", email: "not-an-email" });
      expect(badTrack.status).toBe(400);
      const logged = consoleSpies.flatMap((spy) => spy.mock.calls.flat()).map(String).join("\n");
      expect(logged).not.toContain(CUSTOMER_EMAIL);
      expect(logged).not.toContain("+15550001111");
    } finally {
      consoleSpies.forEach((spy) => spy.mockRestore());
    }
  });
});
