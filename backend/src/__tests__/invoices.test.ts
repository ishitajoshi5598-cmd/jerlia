import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { disconnectTestDb, prisma, resetAndSeedTestDb } from "./helpers";
import { resetLoginRateLimit } from "../lib/loginRateLimit";
import { resetOrderRateLimit } from "../lib/orderRateLimit";
import {
  allocateInvoiceNumberInTx,
  ensureInvoiceNumberForOrder,
  financialYearLabel,
  formatInvoiceNumber,
} from "../lib/invoiceNumbering";
import {
  clearTestPaymentEnv,
  installMockRazorpayFetch,
  paymentSignature,
  setTestPaymentEnv,
} from "./razorpayTestUtils";

let app: import("express").Express;
let razorpay: ReturnType<typeof installMockRazorpayFetch>;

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

async function getVariant(slug: string, ringSize: string) {
  const product = await prisma.product.findUnique({ where: { slug }, include: { variants: true } });
  if (!product) throw new Error(`missing product ${slug}`);
  const variant = product.variants.find((v) => v.ringSize === ringSize);
  if (!variant) throw new Error(`missing variant ${slug} ${ringSize}`);
  return variant;
}

async function placeUnpaidOrder(slug: string, ringSize: string, idempotencyKey: string) {
  const variant = await getVariant(slug, ringSize);
  const res = await request(app)
    .post("/api/orders")
    .send({
      idempotencyKey,
      paymentMethod: "RAZORPAY",
      customer: {
        name: "Alice Buyer",
        email: "alice@example.com",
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
      items: [{ variantId: variant.id, quantity: 1 }],
    })
    .expect(201);
  return {
    orderNumber: res.body.order.orderNumber as string,
    payment: res.body.payment as { razorpayOrderId: string; amountCents: number },
    variant,
  };
}

async function placePaidOrder(slug: string, ringSize: string, idempotencyKey: string) {
  const placed = await placeUnpaidOrder(slug, ringSize, idempotencyKey);
  const paymentId = `pay_test_${idempotencyKey.slice(-18)}`;
  const res = await request(app)
    .post(`/api/orders/${placed.orderNumber}/payment/verify`)
    .send({
      razorpay_payment_id: paymentId,
      razorpay_order_id: placed.payment.razorpayOrderId,
      razorpay_signature: paymentSignature(placed.payment.razorpayOrderId, paymentId),
    })
    .expect(200);
  expect(res.body.order.paymentStatus).toBe("PAID");
  const stored = await prisma.order.findUniqueOrThrow({ where: { orderNumber: placed.orderNumber } });
  return { ...placed, stored };
}

const COMPLETE_SELLER = {
  sellerLegalName: "Jerlia Exports Private Limited",
  sellerAddress: "12 Marine Drive\nMumbai 400020\nIndia",
  sellerGstin: "27ABCDE1234F1Z5",
  sellerIec: "ABCDE1234F",
  sellerLutReference: "LUT/2026-27/001",
  sellerCountryOfOrigin: "India",
};

describe("Indian export invoices", () => {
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
    razorpay.reset();
    await resetAndSeedTestDb();
    await prisma.adminUser.create({
      data: { email: ADMIN_EMAIL, passwordHash: ADMIN_PASSWORD_HASH },
    });
  });

  afterAll(async () => {
    clearTestPaymentEnv();
    vi.unstubAllGlobals();
    await disconnectTestDb();
  });

  it("computes Indian financial years in IST and formats invoice numbers", () => {
    expect(financialYearLabel(new Date("2026-03-31T18:29:59.999Z"))).toBe("2025-26");
    expect(financialYearLabel(new Date("2026-03-31T18:30:00.000Z"))).toBe("2026-27");
    expect(financialYearLabel(new Date("2026-04-01T00:00:00.000Z"))).toBe("2026-27");
    expect(financialYearLabel(new Date("2026-12-17T12:00:00.000Z"))).toBe("2026-27");
    expect(financialYearLabel(new Date("2027-03-31T18:29:59.000Z"))).toBe("2026-27");
    expect(financialYearLabel(new Date("2027-03-31T18:30:00.000Z"))).toBe("2027-28");
    expect(financialYearLabel(new Date("2028-02-29T00:00:00.000Z"))).toBe("2027-28");

    expect(formatInvoiceNumber("2026-27", 1)).toBe("JER/2026-27/0001");
    expect(formatInvoiceNumber("2026-27", 42)).toBe("JER/2026-27/0042");
    expect(formatInvoiceNumber("2026-27", 12345)).toBe("JER/2026-27/12345");
  });

  it("allocates sequential invoice numbers per financial year", async () => {
    const allocate = (iso: string) =>
      prisma.$transaction((tx) => allocateInvoiceNumberInTx(tx, new Date(iso)));

    expect(await allocate("2026-04-01T00:00:00.000Z")).toEqual({
      financialYear: "2026-27",
      invoiceNumber: "JER/2026-27/0001",
    });
    expect(await allocate("2026-12-01T00:00:00.000Z")).toEqual({
      financialYear: "2026-27",
      invoiceNumber: "JER/2026-27/0002",
    });
    expect(await allocate("2027-04-01T00:00:00.000Z")).toEqual({
      financialYear: "2027-28",
      invoiceNumber: "JER/2027-28/0001",
    });
    expect(await allocate("2027-03-31T18:29:59.000Z")).toEqual({
      financialYear: "2026-27",
      invoiceNumber: "JER/2026-27/0003",
    });

    const sequences = await prisma.invoiceSequence.findMany({ orderBy: { financialYear: "asc" } });
    expect(sequences).toEqual([
      expect.objectContaining({ financialYear: "2026-27", lastNumber: 3 }),
      expect.objectContaining({ financialYear: "2027-28", lastNumber: 1 }),
    ]);
  });

  it("snapshots the product HS code, gates invoice download on seller details, and prints the export invoice", async () => {
    await prisma.product.update({
      where: { slug: "alpha-diamond-solitaire" },
      data: { hsCode: "71131910" },
    });

    const paid = await placePaidOrder(
      "alpha-diamond-solitaire",
      "5",
      "idem_invoice_gate_000001"
    );
    const currentFy = financialYearLabel(new Date());
    expect(paid.stored.invoiceNumber).toBe(`JER/${currentFy}/0001`);
    expect(paid.stored.invoiceFinancialYear).toBe(currentFy);

    const item = await prisma.orderItem.findFirstOrThrow({
      where: { orderId: paid.stored.id },
    });
    expect(item.hsCode).toBe("71131910");

    // Later product edits do not change the HS code on the paid order.
    await prisma.product.update({
      where: { slug: "alpha-diamond-solitaire" },
      data: { hsCode: "71139900" },
    });

    const { cookie } = await loginAsAdmin();

    // Default settings have no seller details, so download is blocked.
    const blocked = await request(app)
      .get(`/api/admin/orders/${paid.orderNumber}/invoice`)
      .set("Cookie", cookie)
      .expect(409);
    expect(blocked.body.error).toMatch(/seller details are complete/i);
    for (const label of ["legal name", "address", "GSTIN", "IEC", "LUT reference"]) {
      expect(blocked.body.error).toContain(label);
    }
    expect(blocked.headers["content-disposition"]).toBeUndefined();

    // A single missing field still blocks the download.
    await prisma.storeSettings.update({
      where: { id: 1 },
      data: {
        sellerLegalName: COMPLETE_SELLER.sellerLegalName,
        sellerAddress: COMPLETE_SELLER.sellerAddress,
        sellerGstin: COMPLETE_SELLER.sellerGstin,
        sellerIec: COMPLETE_SELLER.sellerIec,
        sellerLutReference: null,
      },
    });
    const stillBlocked = await request(app)
      .get(`/api/admin/orders/${paid.orderNumber}/invoice`)
      .set("Cookie", cookie)
      .expect(409);
    expect(stillBlocked.body.error).toMatch(/LUT reference/);
    expect(stillBlocked.body.error).not.toMatch(/GSTIN/);

    await prisma.storeSettings.update({ where: { id: 1 }, data: COMPLETE_SELLER });
    const res = await request(app)
      .get(`/api/admin/orders/${paid.orderNumber}/invoice`)
      .set("Cookie", cookie)
      .expect(200);
    expect(res.headers["content-disposition"]).toBe(
      `attachment; filename="invoice-JER-${currentFy}-0001.html"`
    );
    const html = res.text;
    expect(html).toContain(`<strong>Invoice number:</strong> JER/${currentFy}/0001`);
    expect(html).toContain("<td>71131910</td>");
    expect(html).not.toContain("<td>71139900</td>");
    expect(html).toContain("Supply meant for export under LUT without payment of IGST");
    expect(html).toContain("Payment reference: pay_test_");
    expect(html).toContain("Country of origin: India");
  });

  it("never reuses a cancelled order's invoice number and backfills legacy paid orders once", async () => {
    const { cookie, csrfToken } = await loginAsAdmin();
    const currentFy = financialYearLabel(new Date());

    const first = await placePaidOrder(
      "alpha-diamond-solitaire",
      "5",
      "idem_invoice_seq_000001"
    );
    expect(first.stored.invoiceNumber).toBe(`JER/${currentFy}/0001`);

    // Cancelling the paid order does not release its invoice number.
    const beforeCancel = await prisma.order.findUniqueOrThrow({ where: { orderNumber: first.orderNumber } });
    await request(app)
      .post(`/api/admin/orders/${first.orderNumber}/fulfillment`)
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrfToken)
      .send({
        toStatus: "CANCELLED",
        version: beforeCancel.version,
        reason: "Customer requested cancellation",
        confirmOrderNumber: first.orderNumber,
      })
      .expect(200);
    const cancelled = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: first.orderNumber },
    });
    expect(cancelled.status).toBe("CANCELLED");
    expect(cancelled.invoiceNumber).toBe(`JER/${currentFy}/0001`);

    const second = await placePaidOrder(
      "beta-emerald-halo",
      "7",
      "idem_invoice_seq_000002"
    );
    expect(second.stored.invoiceNumber).toBe(`JER/${currentFy}/0002`);

    // Simulate a legacy paid order in a different financial year with no
    // invoice number yet; the backfill allocates once using its payment date.
    await prisma.order.update({
      where: { id: second.stored.id },
      data: {
        invoiceNumber: null,
        invoiceFinancialYear: null,
        paidAt: new Date("2027-04-05T00:00:00.000Z"),
      },
    });
    expect(await ensureInvoiceNumberForOrder(second.stored.id)).toBe("JER/2027-28/0001");
    expect(await ensureInvoiceNumberForOrder(second.stored.id)).toBe("JER/2027-28/0001");
    const backfilled = await prisma.order.findUniqueOrThrow({ where: { id: second.stored.id } });
    expect(backfilled.invoiceNumber).toBe("JER/2027-28/0001");
    expect(backfilled.invoiceFinancialYear).toBe("2027-28");

    // The next paid order in the current year continues from 0002.
    const third = await placePaidOrder(
      "gamma-ruby-band",
      "5",
      "idem_invoice_seq_000003"
    );
    expect(third.stored.invoiceNumber).toBe(`JER/${currentFy}/0003`);

    // Unpaid orders never receive an invoice number from the backfill.
    const unpaid = await placeUnpaidOrder(
      "alpha-diamond-solitaire",
      "6",
      "idem_invoice_seq_000004"
    );
    const unpaidOrder = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: unpaid.orderNumber },
    });
    expect(await ensureInvoiceNumberForOrder(unpaidOrder.id)).toBeNull();
    expect(unpaidOrder.invoiceNumber).toBeNull();

    const sequences = await prisma.invoiceSequence.findMany({ orderBy: { financialYear: "asc" } });
    expect(sequences).toEqual([
      expect.objectContaining({ financialYear: currentFy, lastNumber: 3 }),
      expect.objectContaining({ financialYear: "2027-28", lastNumber: 1 }),
    ]);
  });

  it("prints selected options and engraving details on the export invoice", async () => {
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
      data: { ...COMPLETE_SELLER, engravingPriceCents: 2500 },
    });
    const variant = product.variants.find((v) => v.ringSize === "5")!;

    const placed = await request(app)
      .post("/api/orders")
      .send({
        idempotencyKey: "idem_invoice_options_01",
        paymentMethod: "RAZORPAY",
        customer: {
          name: "Alice Buyer",
          email: "alice@example.com",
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
    const orderNumber = placed.body.order.orderNumber as string;
    const razorpayOrderId = placed.body.payment.razorpayOrderId as string;
    const paymentId = "pay_test_invoice_options";
    await request(app)
      .post(`/api/orders/${orderNumber}/payment/verify`)
      .send({
        razorpay_payment_id: paymentId,
        razorpay_order_id: razorpayOrderId,
        razorpay_signature: paymentSignature(razorpayOrderId, paymentId),
      })
      .expect(200);

    const { cookie } = await loginAsAdmin();
    const res = await request(app)
      .get(`/api/admin/orders/${orderNumber}/invoice`)
      .set("Cookie", cookie)
      .expect(200);
    const html = res.text;
    expect(html).toContain("Metal colour: Rose gold");
    expect(html).toContain("Engraving: &quot;A &amp; J&quot;");
    expect(html).toContain("$1,070.00");
  });
});
