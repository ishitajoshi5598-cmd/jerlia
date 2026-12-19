import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import {
  clearTestMailEnv,
  disconnectTestDb,
  prisma,
  resetAndSeedTestDb,
} from "./helpers";
import { resetLoginRateLimit } from "../lib/loginRateLimit";
import { resetOrderRateLimit } from "../lib/orderRateLimit";
import {
  clearTestPaymentEnv,
  installMockRazorpayFetch,
  paymentSignature,
  setTestPaymentEnv,
  webhookSignature,
} from "./razorpayTestUtils";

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

let app: import("express").Express;
let razorpay: ReturnType<typeof installMockRazorpayFetch>;

const ADMIN_EMAIL = "admin@example.com";
const ADMIN_PASSWORD = "TestAdminPass123!";
const ADMIN_PASSWORD_HASH = bcrypt.hashSync(ADMIN_PASSWORD, 4);
const CUSTOMER_EMAIL = "alice@example.com";
const ALERT_EMAIL = "alerts@jerlia.test";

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

async function getVariant(slug: string, ringSize: string) {
  const product = await prisma.product.findUnique({ where: { slug }, include: { variants: true } });
  if (!product) throw new Error(`missing product ${slug}`);
  const variant = product.variants.find((v) => v.ringSize === ringSize);
  if (!variant) throw new Error(`missing variant ${slug} ${ringSize}`);
  return variant;
}

function orderPayload(
  variantId: number,
  quantity: number,
  idempotencyKey: string,
  customerOverrides: Record<string, string> = {}
) {
  return {
    idempotencyKey,
    paymentMethod: "RAZORPAY",
    customer: {
      name: "Alice Buyer",
      email: CUSTOMER_EMAIL,
      phone: "+15550001111",
      ...customerOverrides,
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

async function placeUnpaidOrder(
  slug: string,
  ringSize: string,
  quantity: number,
  idempotencyKey: string,
  customerOverrides: Record<string, string> = {}
) {
  const variant = await getVariant(slug, ringSize);
  const res = await request(app)
    .post("/api/orders")
    .send(orderPayload(variant.id, quantity, idempotencyKey, customerOverrides))
    .expect(201);
  return {
    order: res.body.order as { orderNumber: string },
    payment: res.body.payment as { razorpayOrderId: string; amountCents: number },
    variant,
  };
}

async function verifyPayment(
  orderNumber: string,
  payment: { razorpayOrderId: string },
  paymentId: string
) {
  const res = await request(app)
    .post(`/api/orders/${orderNumber}/payment/verify`)
    .send({
      razorpay_payment_id: paymentId,
      razorpay_order_id: payment.razorpayOrderId,
      razorpay_signature: paymentSignature(payment.razorpayOrderId, paymentId),
    })
    .expect(200);
  return res;
}

function orderPaidEvent(razorpayOrderId: string, paymentId: string, amount: number) {
  return {
    entity: "event",
    event: "order.paid",
    payload: {
      order: {
        entity: {
          id: razorpayOrderId,
          amount,
          amount_paid: amount,
          currency: "USD",
          status: "paid",
        },
      },
      payment: {
        entity: {
          id: paymentId,
          order_id: razorpayOrderId,
          amount,
          currency: "USD",
          status: "captured",
        },
      },
    },
  };
}

function postWebhook(payload: unknown, eventId: string) {
  const raw = JSON.stringify(payload);
  return request(app)
    .post("/api/payments/razorpay/webhook")
    .set("Content-Type", "application/json")
    .set("X-Razorpay-Event-Id", eventId)
    .set("X-Razorpay-Signature", webhookSignature(raw))
    .send(raw);
}

function configureMail() {
  process.env.SMTP_HOST = "smtp.test.local";
  process.env.SMTP_PORT = "2525";
  process.env.MAIL_FROM = "Jerlia <orders@jerlia.test>";
  process.env.STORE_ALERT_EMAIL = ALERT_EMAIL;
}

describe("Order email outbox", () => {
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

  it("sends the customer receipt and admin alert exactly once on verified payment", async () => {
    const { order, payment } = await placeUnpaidOrder(
      "alpha-diamond-solitaire",
      "5",
      1,
      "idem_email_once_000001",
      { name: "Alice <b>Buyer</b>" }
    );

    const paymentId = "pay_test_email_once";
    const verified = await verifyPayment(order.orderNumber, payment, paymentId);
    expect(verified.body.order.paymentStatus).toBe("PAID");

    expect(mailMock.createTransport).toHaveBeenCalledTimes(2);
    expect(mailMock.sendMail).toHaveBeenCalledTimes(2);
    const messages = mailMock.sendMail.mock.calls.map(([message]) => message);
    const receipt = messages.find((message) => message.to === CUSTOMER_EMAIL);
    const alert = messages.find((message) => message.to === ALERT_EMAIL);
    expect(receipt).toBeTruthy();
    expect(alert).toBeTruthy();

    expect(receipt!.from).toBe("Jerlia <orders@jerlia.test>");
    expect(receipt!.subject).toContain(order.orderNumber);
    expect(receipt!.subject).toMatch(/receipt/i);
    expect(receipt!.text).toContain(`Order number: ${order.orderNumber}`);
    expect(receipt!.text).toContain("Total paid: $995.00 USD");
    expect(receipt!.html).toContain("Alice &lt;b&gt;Buyer&lt;/b&gt;");
    expect(receipt!.html).not.toContain("<b>Buyer</b>");

    expect(alert!.subject).toContain(order.orderNumber);
    expect(alert!.text).toContain(CUSTOMER_EMAIL);
    expect(alert!.text).toContain(paymentId);

    const emails = await prisma.orderEmail.findMany({
      where: { order: { orderNumber: order.orderNumber } },
    });
    expect(emails).toHaveLength(2);
    expect(new Set(emails.map((email) => email.type))).toEqual(
      new Set(["ORDER_RECEIPT", "ADMIN_PAID_ALERT"])
    );
    for (const email of emails) {
      expect(email.status).toBe("SENT");
      expect(email.attempts).toBe(1);
      expect(email.sentAt).not.toBeNull();
      expect(email.lastError).toBeNull();
    }

    // Repeating verification does not send the receipt or alert again.
    const duplicateVerify = await verifyPayment(order.orderNumber, payment, paymentId);
    expect(duplicateVerify.body.alreadyVerified).toBe(true);
    expect(mailMock.sendMail).toHaveBeenCalledTimes(2);

    // A different webhook event for the same already-paid order also sends nothing.
    const webhook = await postWebhook(
      orderPaidEvent(payment.razorpayOrderId, paymentId, payment.amountCents),
      "evt_email_duplicate_1"
    ).expect(200);
    expect(webhook.body.received).toBe(true);
    expect(mailMock.sendMail).toHaveBeenCalledTimes(2);
    expect(await prisma.orderEmail.count()).toBe(2);

    // The public confirmation lookup only exposes whether the receipt was sent.
    const lookup = await request(app).get(`/api/orders/${order.orderNumber}`).expect(200);
    expect(lookup.body.order.receiptEmailSent).toBe(true);
    const serialized = JSON.stringify(lookup.body);
    expect(serialized).not.toContain(CUSTOMER_EMAIL);
    expect(serialized).not.toContain("Your order is confirmed");
  });

  it("records safe email failures without blocking payment, hides raw errors, and lets admin retry once", async () => {
    const leakedName = "Alice Private";
    const rawSmtpError = Object.assign(
      new Error(`550 ${CUSTOMER_EMAIL} rejected: Your order is confirmed for ${leakedName}`),
      { code: "EENVELOPE", responseCode: 550 }
    );
    mailMock.sendMail.mockRejectedValue(rawSmtpError);

    const consoleSpies = (["log", "info", "warn", "error", "debug"] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => {})
    );

    try {
      const { order, payment } = await placeUnpaidOrder(
        "alpha-diamond-solitaire",
        "5",
        1,
        "idem_email_retry_000001",
        { name: leakedName }
      );
      const verified = await verifyPayment(order.orderNumber, payment, "pay_test_email_fail");
      expect(verified.body.order.paymentStatus).toBe("PAID");

      // Payment is fully recorded even though both emails failed.
      const storedOrder = await prisma.order.findUniqueOrThrow({
        where: { orderNumber: order.orderNumber },
      });
      expect(storedOrder.paymentStatus).toBe("PAID");
      expect(storedOrder.paidAt).not.toBeNull();
      expect(storedOrder.invoiceNumber).toMatch(/^JER\//);

      const failed = await prisma.orderEmail.findMany({
        where: { order: { orderNumber: order.orderNumber } },
      });
      expect(failed).toHaveLength(2);
      for (const email of failed) {
        expect(email.status).toBe("FAILED");
        expect(email.attempts).toBe(1);
        expect(email.sentAt).toBeNull();
        expect(email.lastError).toBe("SMTP delivery failed (EENVELOPE)");
        expect(email.lastError).not.toContain(CUSTOMER_EMAIL);
        expect(email.lastError).not.toContain(leakedName);
        expect(email.lastError).not.toContain("Your order");
      }

      // No customer details or email contents were written to logs.
      const logged = consoleSpies
        .flatMap((spy) => spy.mock.calls.flat().map((arg) => String(arg)))
        .join("\n");
      expect(logged).not.toContain(CUSTOMER_EMAIL);
      expect(logged).not.toContain(leakedName);
      expect(logged).not.toContain("Your order is confirmed");

      const lookup = await request(app).get(`/api/orders/${order.orderNumber}`).expect(200);
      expect(lookup.body.order.receiptEmailSent).toBe(false);

      const { cookie, csrfToken } = await loginAsAdmin();
      const detail = await request(app)
        .get(`/api/admin/orders/${order.orderNumber}`)
        .set("Cookie", cookie)
        .expect(200);
      const outbox = detail.body.order.emails as Array<{
        id: number;
        type: string;
        status: string;
        attempts: number;
        lastError: string | null;
      }>;
      expect(outbox).toHaveLength(2);
      expect(outbox.every((email) => email.status === "FAILED")).toBe(true);
      expect(outbox.every((email) => email.lastError === "SMTP delivery failed (EENVELOPE)")).toBe(
        true
      );
      const receiptRow = outbox.find((email) => email.type === "ORDER_RECEIPT")!;
      const alertRow = outbox.find((email) => email.type === "ADMIN_PAID_ALERT")!;

      // Retry requires CSRF.
      await request(app)
        .post(`/api/admin/orders/${order.orderNumber}/emails/${receiptRow.id}/retry`)
        .set("Cookie", cookie)
        .expect(403);

      // Once SMTP recovers, the admin retry sends the receipt exactly once.
      mailMock.sendMail.mockReset();
      mailMock.sendMail.mockResolvedValue(undefined);
      const retried = await request(app)
        .post(`/api/admin/orders/${order.orderNumber}/emails/${receiptRow.id}/retry`)
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .expect(200);
      expect(retried.body.email).toMatchObject({
        id: receiptRow.id,
        type: "ORDER_RECEIPT",
        status: "SENT",
        attempts: 2,
        lastError: null,
      });
      expect(retried.body.email.sentAt).toBeTruthy();
      expect(mailMock.sendMail).toHaveBeenCalledTimes(1);
      expect(mailMock.sendMail.mock.calls[0][0].to).toBe(CUSTOMER_EMAIL);

      // A SENT email can never be retried or resent.
      const resend = await request(app)
        .post(`/api/admin/orders/${order.orderNumber}/emails/${receiptRow.id}/retry`)
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .expect(409);
      expect(resend.body.error).toMatch(/already been sent/i);
      expect(mailMock.sendMail).toHaveBeenCalledTimes(1);

      // Retry the admin alert too.
      const alertRetry = await request(app)
        .post(`/api/admin/orders/${order.orderNumber}/emails/${alertRow.id}/retry`)
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .expect(200);
      expect(alertRetry.body.email.status).toBe("SENT");
      expect(alertRetry.body.email.attempts).toBe(2);
      expect(mailMock.sendMail).toHaveBeenCalledTimes(2);
      expect(mailMock.sendMail.mock.calls[1][0].to).toBe(ALERT_EMAIL);

      const lookupAfter = await request(app).get(`/api/orders/${order.orderNumber}`).expect(200);
      expect(lookupAfter.body.order.receiptEmailSent).toBe(true);
    } finally {
      consoleSpies.forEach((spy) => spy.mockRestore());
    }
  });

  it("requires tracking details to ship, sends the shipped email once, and still updates status when email fails", async () => {
    const { cookie, csrfToken } = await loginAsAdmin();

    const first = await placeUnpaidOrder(
      "alpha-diamond-solitaire",
      "5",
      1,
      "idem_ship_email_000001",
      { name: "Bob <Ship> Buyer" }
    );
    await verifyPayment(first.order.orderNumber, first.payment, "pay_test_ship_1");
    expect(mailMock.sendMail).toHaveBeenCalledTimes(2);
    mailMock.sendMail.mockClear();

    const firstBeforeAccept = await prisma.order.findUniqueOrThrow({ where: { orderNumber: first.order.orderNumber } });
    await request(app)
      .post(`/api/admin/orders/${first.order.orderNumber}/fulfillment`)
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrfToken)
      .send({ toStatus: "ACCEPTED", version: firstBeforeAccept.version })
      .expect(200);

    // Shipping requires both a tracking number and a carrier.
    const firstBeforeMissingCarrier = await prisma.order.findUniqueOrThrow({ where: { orderNumber: first.order.orderNumber } });
    const missingCarrier = await request(app)
      .post(`/api/admin/orders/${first.order.orderNumber}/fulfillment`)
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrfToken)
      .send({ toStatus: "SHIPPED", version: firstBeforeMissingCarrier.version, trackingNumber: "TRACK-1" })
      .expect(400);
    expect(JSON.stringify(missingCarrier.body)).toMatch(/carrier|required/i);
    expect(await prisma.orderEmail.count({ where: { type: "ORDER_SHIPPED" } })).toBe(0);

    const firstBeforeReady = await prisma.order.findUniqueOrThrow({ where: { orderNumber: first.order.orderNumber } });
    await request(app)
      .post(`/api/admin/orders/${first.order.orderNumber}/fulfillment`)
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrfToken)
      .send({ toStatus: "READY_TO_SHIP", version: firstBeforeReady.version })
      .expect(200);
    mailMock.sendMail.mockClear();
    const firstBeforeShip = await prisma.order.findUniqueOrThrow({ where: { orderNumber: first.order.orderNumber } });
    const shipped = await request(app)
      .post(`/api/admin/orders/${first.order.orderNumber}/fulfillment`)
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrfToken)
      .send({
        toStatus: "SHIPPED",
        version: firstBeforeShip.version,
        trackingNumber: "TRK-12345",
        carrier: "UPS",
      })
      .expect(200);
    expect(shipped.body.order).toMatchObject({
      status: "SHIPPED",
      trackingNumber: "TRK-12345",
      carrier: "UPS",
    });
    expect(shipped.body.order.shippedAt).toBeTruthy();

    expect(mailMock.sendMail).toHaveBeenCalledTimes(1);
    const shippedMessage = mailMock.sendMail.mock.calls[0][0];
    expect(shippedMessage.to).toBe(CUSTOMER_EMAIL);
    expect(shippedMessage.subject).toContain(first.order.orderNumber);
    expect(shippedMessage.subject).toMatch(/shipped/i);
    expect(shippedMessage.text).toContain("Carrier: UPS");
    expect(shippedMessage.text).toContain("Tracking number: TRK-12345");
    expect(shippedMessage.html).toContain("UPS");
    expect(shippedMessage.html).toContain("TRK-12345");
    expect(shippedMessage.html).toContain("Bob &lt;Ship&gt; Buyer");

    const shippedRows = await prisma.orderEmail.findMany({
      where: { order: { orderNumber: first.order.orderNumber }, type: "ORDER_SHIPPED" },
    });
    expect(shippedRows).toHaveLength(1);
    expect(shippedRows[0].status).toBe("SENT");
    expect(shippedRows[0].attempts).toBe(1);

    // Second order: SMTP and alert email are not configured. Payment and
    // fulfilment must still succeed, with retry records left for the admin.
    const second = await placeUnpaidOrder(
      "beta-emerald-halo",
      "7",
      1,
      "idem_ship_email_000002"
    );
    clearTestMailEnv();
    mailMock.sendMail.mockClear();
    await verifyPayment(second.order.orderNumber, second.payment, "pay_test_ship_2");
    expect(mailMock.sendMail).not.toHaveBeenCalled();

    const secondBeforeAccept = await prisma.order.findUniqueOrThrow({ where: { orderNumber: second.order.orderNumber } });
    await request(app)
      .post(`/api/admin/orders/${second.order.orderNumber}/fulfillment`)
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrfToken)
      .send({ toStatus: "ACCEPTED", version: secondBeforeAccept.version })
      .expect(200);
    const secondBeforeReady = await prisma.order.findUniqueOrThrow({ where: { orderNumber: second.order.orderNumber } });
    await request(app)
      .post(`/api/admin/orders/${second.order.orderNumber}/fulfillment`)
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrfToken)
      .send({ toStatus: "READY_TO_SHIP", version: secondBeforeReady.version })
      .expect(200);
    const secondBeforeShip = await prisma.order.findUniqueOrThrow({ where: { orderNumber: second.order.orderNumber } });
    const shippedWhileMailDown = await request(app)
      .post(`/api/admin/orders/${second.order.orderNumber}/fulfillment`)
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrfToken)
      .send({ toStatus: "SHIPPED", version: secondBeforeShip.version, trackingNumber: "1Z99999", carrier: "UPS" })
      .expect(200);
    expect(shippedWhileMailDown.body.order.status).toBe("SHIPPED");

    const secondEmails = await prisma.orderEmail.findMany({
      where: { order: { orderNumber: second.order.orderNumber } },
    });
    expect(secondEmails.map((email) => email.type).sort()).toEqual([
      "ADMIN_PAID_ALERT",
      "ORDER_ACCEPTED",
      "ORDER_RECEIPT",
      "ORDER_SHIPPED",
    ]);
    const receiptRow = secondEmails.find((email) => email.type === "ORDER_RECEIPT")!;
    const alertRow = secondEmails.find((email) => email.type === "ADMIN_PAID_ALERT")!;
    const shippedRow = secondEmails.find((email) => email.type === "ORDER_SHIPPED")!;
    expect(receiptRow.status).toBe("FAILED");
    expect(receiptRow.lastError).toBe("SMTP is not configured");
    expect(alertRow.status).toBe("FAILED");
    expect(alertRow.lastError).toBe("STORE_ALERT_EMAIL is not configured");
    expect(shippedRow.status).toBe("FAILED");
    expect(shippedRow.lastError).toBe("SMTP is not configured");

    // Restoring SMTP lets the admin retry the shipped notification.
    configureMail();
    const retried = await request(app)
      .post(`/api/admin/orders/${second.order.orderNumber}/emails/${shippedRow.id}/retry`)
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrfToken)
      .expect(200);
    expect(retried.body.email).toMatchObject({ status: "SENT", attempts: 2, lastError: null });
    expect(mailMock.sendMail).toHaveBeenCalledTimes(1);
    expect(mailMock.sendMail.mock.calls[0][0].subject).toContain(second.order.orderNumber);
    expect(mailMock.sendMail.mock.calls[0][0].text).toContain("Tracking number: 1Z999");
  });

  it("includes selected options and engraving in the customer receipt and admin alert", async () => {
    const product = await prisma.product.update({
      where: { slug: "alpha-diamond-solitaire" },
      data: {
        optionGroups: {
          create: [
            {
              kind: "METAL_COLOUR",
              label: "Metal colour",
              sortOrder: 1,
              options: {
                create: [
                  {
                    value: "ROSE_GOLD",
                    label: "Rose gold",
                    priceAdjustment: 5000,
                    sortOrder: 1,
                  },
                ],
              },
            },
          ],
        },
      },
      include: { variants: true },
    });
    await prisma.storeSettings.update({
      where: { id: 1 },
      data: { engravingPriceCents: 2500 },
    });
    const variant = product.variants.find((v) => v.ringSize === "5")!;

    const res = await request(app)
      .post("/api/orders")
      .send({
        idempotencyKey: "idem_email_options_0001",
        paymentMethod: "RAZORPAY",
        customer: {
          name: "Alice Buyer",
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
        items: [
          {
            variantId: variant.id,
            quantity: 1,
            selectedOptions: [{ kind: "METAL_COLOUR", value: "ROSE_GOLD" }],
            engravingText: "A & J",
          },
        ],
      })
      .expect(201);
    const orderNumber = res.body.order.orderNumber as string;
    const payment = res.body.payment as { razorpayOrderId: string };
    await verifyPayment(orderNumber, payment, "pay_test_email_options");

    expect(mailMock.sendMail).toHaveBeenCalledTimes(2);
    const messages = mailMock.sendMail.mock.calls.map(([message]) => message);
    const receipt = messages.find((message) => message.to === CUSTOMER_EMAIL)!;
    const alert = messages.find((message) => message.to === ALERT_EMAIL)!;

    for (const message of [receipt, alert]) {
      expect(message.text).toContain("Metal colour: Rose gold");
      expect(message.text).toContain('Engraving: "A & J"');
      expect(message.html).toContain("Metal colour: Rose gold");
      expect(message.html).toContain("Engraving: &quot;A &amp; J&quot;");
    }
    expect(receipt.text).toContain("Total paid: $1,070.00 USD");
    expect(alert.text).toContain("Total paid: $1,070.00 USD");
  });
});
