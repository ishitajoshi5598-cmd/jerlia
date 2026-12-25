import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { disconnectTestDb, prisma, resetAndSeedTestDb } from "./helpers";
import { resetLoginRateLimit } from "../lib/loginRateLimit";
import { resetOrderRateLimit } from "../lib/orderRateLimit";
import {
  calculateUnitPriceCents,
  formatEngravingLabel,
  formatOrderOptionLine,
  isValidEngravingText,
  normalizeEngravingText,
  parseOrderOptionSnapshots,
  resolveSelectedOptions,
} from "../lib/productOptions";
import { resolvePricedLine } from "../lib/orderLines";
import {
  clearTestPaymentEnv,
  installMockRazorpayFetch,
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

function orderBody(
  idempotencyKey: string,
  items: Array<Record<string, unknown>>
) {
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
    items,
  };
}

const ROSE_18K_2CT = [
  { kind: "METAL_COLOUR", value: "ROSE_GOLD" },
  { kind: "PURITY", value: "18K" },
  { kind: "CARAT", value: "2ct" },
];

const YELLOW_10K_1CT = [
  { kind: "METAL_COLOUR", value: "YELLOW_GOLD" },
  { kind: "PURITY", value: "10K" },
  { kind: "CARAT", value: "1ct" },
];

/**
 * Adds three option groups to Alpha (base 100000):
 * - Metal colour: Yellow gold +0, Rose gold +5000, Platinum +20000 (disabled)
 * - Purity: 10K -15000, 14K +0, 18K +35000
 * - Carat: 1ct +0, 2ct +120000
 */
async function configureAlpha() {
  return prisma.product.update({
    where: { slug: "alpha-diamond-solitaire" },
    data: {
      madeToOrder: true,
      dispatchDays: 15,
      optionGroups: {
        create: [
          {
            kind: "METAL_COLOUR",
            label: "Metal colour",
            sortOrder: 1,
            options: {
              create: [
                { value: "YELLOW_GOLD", label: "Yellow gold", priceAdjustment: 0, sortOrder: 1 },
                { value: "ROSE_GOLD", label: "Rose gold", priceAdjustment: 5000, sortOrder: 2 },
                {
                  value: "PLATINUM",
                  label: "Platinum",
                  priceAdjustment: 20000,
                  enabled: false,
                  sortOrder: 3,
                },
              ],
            },
          },
          {
            kind: "PURITY",
            label: "Purity",
            sortOrder: 2,
            options: {
              create: [
                { value: "10K", label: "10K", priceAdjustment: -15000, sortOrder: 1 },
                { value: "14K", label: "14K", priceAdjustment: 0, sortOrder: 2 },
                { value: "18K", label: "18K", priceAdjustment: 35000, sortOrder: 3 },
              ],
            },
          },
          {
            kind: "CARAT",
            label: "Carat",
            sortOrder: 3,
            options: {
              create: [
                { value: "1ct", label: "1ct", priceAdjustment: 0, sortOrder: 1 },
                { value: "2ct", label: "2ct", priceAdjustment: 120000, sortOrder: 2 },
              ],
            },
          },
        ],
      },
    },
    include: { variants: true },
  });
}

async function setEngravingPrice(cents: number) {
  await prisma.storeSettings.update({
    where: { id: 1 },
    data: { engravingPriceCents: cents },
  });
}

function adminProductPayload(overrides: Record<string, unknown> = {}) {
  return {
    name: "Option Ring",
    slug: "option-ring",
    description: "A ring with configurable options.",
    basePriceDollars: "1000.00",
    metal: "YELLOW_GOLD",
    purity: "18K",
    stone: "DIAMOND",
    style: "SOLITAIRE",
    shape: "ROUND",
    weightGrams: "3.20",
    isFeatured: false,
    isActive: true,
    madeToOrder: true,
    dispatchDays: 12,
    images: [
      { url: "/images/rings/alpha-diamond-solitaire-1.svg", altText: "Front", metal: "YELLOW_GOLD" },
      { url: "/images/rings/alpha-diamond-solitaire-2.svg", altText: "Side", metal: null },
    ],
    variants: [
      { ringSize: "6", stock: 4, sku: "OPTION-RING-6", priceAdjustmentDollars: "0.00" },
    ],
    optionGroups: [
      {
        kind: "METAL_COLOUR",
        label: "Metal colour",
        options: [
          { value: "YELLOW_GOLD", label: "Yellow gold", priceAdjustmentDollars: "0.00", enabled: true },
          { value: "WHITE_GOLD", label: "White gold", priceAdjustmentDollars: "0.00", enabled: true },
          { value: "ROSE_GOLD", label: "Rose gold", priceAdjustmentDollars: "50.00", enabled: false },
        ],
      },
      {
        kind: "CARAT",
        label: "Carat",
        options: [
          { value: "1ct", label: "1ct", priceAdjustmentDollars: "0.00", enabled: false },
          { value: "2ct", label: "2ct", priceAdjustmentDollars: "1200.00", enabled: true },
        ],
      },
    ],
    ...overrides,
  };
}

const noStone = {
  setting: { isSetting: false, shape: null, settingShapes: [] },
  stone: undefined,
  stonePrices: new Map<string, number>(),
};

describe("Product options, engraving, configurator settings & snapshots", () => {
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
    clearTestPaymentEnv();
    setTestPaymentEnv();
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

  describe("server-side pricing and validation helpers", () => {
    it("calculates unit price as base + size + options + engraving using integer cents", () => {
      expect(
        calculateUnitPriceCents({
          basePriceCents: 100000,
          variantAdjustmentCents: -500,
          optionAdjustmentCents: 35000 + 120000 - 15000,
          engravingPriceCents: 2500,
        })
      ).toBe(242000);
      expect(
        calculateUnitPriceCents({
          basePriceCents: 100000,
          variantAdjustmentCents: 0,
          optionAdjustmentCents: 0,
          engravingPriceCents: 0,
        })
      ).toBe(100000);
    });

    it("validates engraving length, characters and normalization", () => {
      expect(isValidEngravingText("A & J 2026!")).toBe(true);
      expect(isValidEngravingText("Forever, (us) - 2.0")).toBe(true);
      expect(isValidEngravingText("x".repeat(20))).toBe(true);
      expect(isValidEngravingText("x".repeat(21))).toBe(false);
      expect(isValidEngravingText("<script>")).toBe(false);
      expect(isValidEngravingText("diamond 💎")).toBe(false);
      expect(isValidEngravingText("line\nbreak")).toBe(false);

      expect(normalizeEngravingText("   ")).toBeNull();
      expect(normalizeEngravingText("  A & J  ")).toBe("A & J");
    });

    it("keeps gold purities on gold and platinum purities on platinum", () => {
      const option = (value: string, priceAdjustment = 0) => ({
        value,
        label: value,
        priceAdjustment,
        enabled: true,
      });
      const groups = (purities: string[]) => [
        {
          kind: "METAL_COLOUR" as const,
          label: "Metal colour",
          options: [option("YELLOW_GOLD"), option("PLATINUM")],
        },
        { kind: "PURITY" as const, label: "Purity", options: purities.map((p) => option(p)) },
      ];
      const choose = (metal: string, purity: string, purities = ["10K", "PT950"]) =>
        resolveSelectedOptions(groups(purities), [
          { kind: "METAL_COLOUR", value: metal },
          { kind: "PURITY", value: purity },
        ]).ok;

      expect(choose("PLATINUM", "PT950")).toBe(true);
      expect(choose("YELLOW_GOLD", "10K")).toBe(true);
      expect(choose("PLATINUM", "10K")).toBe(false);
      expect(choose("YELLOW_GOLD", "PT950")).toBe(false);
      // No platinum purity saved: the ring stays buyable.
      expect(choose("PLATINUM", "10K", ["10K"])).toBe(true);
    });

    it("requires one enabled selection per active option group and rejects unknown or disabled values", () => {
      const groups = [
        {
          kind: "METAL_COLOUR" as const,
          label: "Metal colour",
          options: [
            { value: "YELLOW_GOLD", label: "Yellow gold", priceAdjustment: 0, enabled: true },
            { value: "PLATINUM", label: "Platinum", priceAdjustment: 20000, enabled: false },
          ],
        },
        {
          kind: "PURITY" as const,
          label: "Purity",
          options: [
            { value: "10K", label: "10K", priceAdjustment: -15000, enabled: true },
            { value: "18K", label: "18K", priceAdjustment: 35000, enabled: true },
          ],
        },
      ];

      const ok = resolveSelectedOptions(groups, [
        { kind: "PURITY", value: "18K" },
        { kind: "METAL_COLOUR", value: "YELLOW_GOLD" },
      ]);
      expect(ok).toEqual({
        ok: true,
        result: {
          snapshots: [
            {
              kind: "METAL_COLOUR",
              groupLabel: "Metal colour",
              value: "YELLOW_GOLD",
              label: "Yellow gold",
              priceAdjustmentCents: 0,
            },
            {
              kind: "PURITY",
              groupLabel: "Purity",
              value: "18K",
              label: "18K",
              priceAdjustmentCents: 35000,
            },
          ],
          optionAdjustmentCents: 35000,
        },
      });

      expect(
        resolveSelectedOptions(groups, [{ kind: "METAL_COLOUR", value: "YELLOW_GOLD" }])
      ).toEqual({ ok: false, message: "Purity selection is required" });

      expect(
        resolveSelectedOptions(groups, [
          { kind: "METAL_COLOUR", value: "PLATINUM" },
          { kind: "PURITY", value: "18K" },
        ])
      ).toEqual({ ok: false, message: "Metal colour selection is not available" });

      expect(
        resolveSelectedOptions(groups, [
          { kind: "METAL_COLOUR", value: "YELLOW_GOLD" },
          { kind: "PURITY", value: "18K" },
          { kind: "CARAT", value: "1ct" },
        ])
      ).toEqual({ ok: false, message: "Selected option is not available for this product" });

      expect(
        resolveSelectedOptions(groups, [
          { kind: "METAL_COLOUR", value: "YELLOW_GOLD" },
          { kind: "METAL_COLOUR", value: "ROSE_GOLD" },
          { kind: "PURITY", value: "18K" },
        ])
      ).toEqual({ ok: false, message: "Each option can only be selected once" });
    });

    it("resolves priced lines with engraving fee only when engraving text is present", () => {
      const groups = [
        {
          kind: "CARAT" as const,
          label: "Carat",
          options: [{ value: "2ct", label: "2ct", priceAdjustment: 120000, enabled: true }],
        },
      ];
      const priced = resolvePricedLine({
        ...noStone,
        basePriceCents: 100000,
        variantAdjustmentCents: -500,
        optionGroups: groups,
        selectedOptions: [{ kind: "CARAT", value: "2ct" }],
        engravingText: "  Always  ",
        engravingPriceCents: 2500,
      });
      expect(priced).toEqual({
        ok: true,
        line: {
          snapshots: [
            {
              kind: "CARAT",
              groupLabel: "Carat",
              value: "2ct",
              label: "2ct",
              priceAdjustmentCents: 120000,
            },
          ],
          optionAdjustmentCents: 120000,
          engravingText: "Always",
          engravingPriceCents: 2500,
          unitPriceCents: 222000,
        },
      });

      const noEngraving = resolvePricedLine({
        ...noStone,
        basePriceCents: 100000,
        variantAdjustmentCents: 0,
        optionGroups: groups,
        selectedOptions: [{ kind: "CARAT", value: "2ct" }],
        engravingText: "   ",
        engravingPriceCents: 2500,
      });
      expect(noEngraving.ok && noEngraving.line.engravingText).toBeNull();
      expect(noEngraving.ok && noEngraving.line.engravingPriceCents).toBe(0);
      expect(noEngraving.ok && noEngraving.line.unitPriceCents).toBe(220000);

      const badEngraving = resolvePricedLine({
        ...noStone,
        basePriceCents: 100000,
        variantAdjustmentCents: 0,
        optionGroups: [],
        selectedOptions: [],
        engravingText: "<bad>",
        engravingPriceCents: 2500,
      });
      expect(badEngraving.ok).toBe(false);
      expect(!badEngraving.ok && badEngraving.field).toBe("engraving");

      const negative = resolvePricedLine({
        ...noStone,
        basePriceCents: 10000,
        variantAdjustmentCents: 0,
        optionGroups: [
          {
            kind: "PURITY",
            label: "Purity",
            options: [{ value: "10K", label: "10K", priceAdjustment: -15000, enabled: true }],
          },
        ],
        selectedOptions: [{ kind: "PURITY", value: "10K" }],
        engravingText: null,
        engravingPriceCents: 0,
      });
      expect(negative).toEqual({
        ok: false,
        message: "This configuration is not available",
        field: "options",
      });
    });

    it("parses and formats option/engraving snapshots for invoices and emails", () => {
      const snapshots = parseOrderOptionSnapshots([
        {
          kind: "METAL_COLOUR",
          groupLabel: "Metal colour",
          value: "ROSE_GOLD",
          label: "Rose gold",
          priceAdjustmentCents: 5000,
        },
        { invalid: true },
      ]);
      expect(snapshots).toHaveLength(1);
      expect(formatOrderOptionLine(snapshots[0])).toBe("Metal colour: Rose gold");
      expect(formatEngravingLabel("A & J")).toBe('Engraving: "A & J"');
      expect(formatEngravingLabel(null)).toBeNull();
      expect(parseOrderOptionSnapshots(null)).toEqual([]);
    });
  });

  describe("public product payload", () => {
    it("exposes option groups with only enabled options, metal-tagged images and dispatch fields", async () => {
      await configureAlpha();

      const res = await request(app).get("/api/products/alpha-diamond-solitaire").expect(200);
      const product = res.body.product;
      expect(product.madeToOrder).toBe(true);
      expect(product.dispatchDays).toBe(15);
      expect(product.optionGroups.map((g: { kind: string }) => g.kind)).toEqual([
        "METAL_COLOUR",
        "PURITY",
        "CARAT",
      ]);
      const metal = product.optionGroups[0];
      expect(metal).toMatchObject({ kind: "METAL_COLOUR", label: "Metal colour", sortOrder: 1 });
      expect(metal.options.map((o: { value: string }) => o.value)).toEqual([
        "YELLOW_GOLD",
        "ROSE_GOLD",
      ]);
      expect(metal.options[1]).toEqual({
        value: "ROSE_GOLD",
        label: "Rose gold",
        priceAdjustment: 5000,
        sortOrder: 2,
      });
      expect(metal.options[0]).not.toHaveProperty("enabled");
      expect(metal.options.some((o: { value: string }) => o.value === "PLATINUM")).toBe(false);

      // A group with no enabled options is hidden from the public payload.
      await prisma.productOption.updateMany({
        where: {
          group: { product: { slug: "alpha-diamond-solitaire" }, kind: "CARAT" },
        },
        data: { enabled: false },
      });
      const after = await request(app).get("/api/products/alpha-diamond-solitaire").expect(200);
      expect(after.body.product.optionGroups.map((g: { kind: string }) => g.kind)).toEqual([
        "METAL_COLOUR",
        "PURITY",
      ]);

      // Products without options keep defaults.
      const beta = await request(app).get("/api/products/beta-emerald-halo").expect(200);
      expect(beta.body.product.madeToOrder).toBe(false);
      expect(beta.body.product.dispatchDays).toBe(3);
      expect(beta.body.product.optionGroups).toEqual([]);
    });
  });

  describe("POST /api/cart/quote", () => {
    it("prices selected options and engraving on the server and snaps their labels", async () => {
      const product = await configureAlpha();
      await setEngravingPrice(2500);
      const variant = product.variants.find((v) => v.ringSize === "6")!;

      const res = await request(app)
        .post("/api/cart/quote")
        .send({
          items: [
            {
              variantId: variant.id,
              selectedOptions: ROSE_18K_2CT,
              engravingText: "  A & J 2026  ",
            },
          ],
        })
        .expect(200);

      expect(res.body.items).toHaveLength(1);
      const quote = res.body.items[0];
      expect(quote).toMatchObject({
        variantId: variant.id,
        ringSize: "6",
        stock: 3,
        available: true,
        reason: null,
        engravingText: "A & J 2026",
        optionAdjustmentCents: 5000 + 35000 + 120000,
        engravingPriceCents: 2500,
        unitPriceCents: 100000 + 5000 + 35000 + 120000 + 2500,
        currency: "USD",
      });
      expect(quote.selectedOptions).toEqual([
        {
          kind: "METAL_COLOUR",
          groupLabel: "Metal colour",
          value: "ROSE_GOLD",
          label: "Rose gold",
          priceAdjustmentCents: 5000,
        },
        {
          kind: "PURITY",
          groupLabel: "Purity",
          value: "18K",
          label: "18K",
          priceAdjustmentCents: 35000,
        },
        {
          kind: "CARAT",
          groupLabel: "Carat",
          value: "2ct",
          label: "2ct",
          priceAdjustmentCents: 120000,
        },
      ]);
    });

    it("flags invalid, missing or disabled options, out-of-stock sizes, and unknown variants", async () => {
      const product = await configureAlpha();
      const size6 = product.variants.find((v) => v.ringSize === "6")!;
      const size7 = product.variants.find((v) => v.ringSize === "7")!; // stock 0

      const res = await request(app)
        .post("/api/cart/quote")
        .send({
          items: [
            {
              variantId: size6.id,
              selectedOptions: [
                { kind: "METAL_COLOUR", value: "PLATINUM" }, // disabled
                { kind: "PURITY", value: "18K" },
                { kind: "CARAT", value: "1ct" },
              ],
            },
            {
              variantId: size6.id,
              selectedOptions: [
                { kind: "METAL_COLOUR", value: "YELLOW_GOLD" },
                { kind: "PURITY", value: "14K" },
                // missing CARAT
              ],
            },
            {
              variantId: size6.id,
              selectedOptions: [
                { kind: "METAL_COLOUR", value: "YELLOW_GOLD" },
                { kind: "PURITY", value: "14K" },
                { kind: "CARAT", value: "9ct" }, // unknown
              ],
            },
            {
              variantId: size7.id,
              selectedOptions: YELLOW_10K_1CT,
            },
            {
              variantId: 999999,
              selectedOptions: [{ kind: "CARAT", value: "1ct" }],
            },
          ],
        })
        .expect(200);

      const items = res.body.items;
      expect(items).toHaveLength(5);

      expect(items[0]).toMatchObject({
        available: false,
        reason: "invalid_options",
        reasonMessage: "Metal colour selection is not available",
      });
      expect(items[1]).toMatchObject({
        available: false,
        reason: "invalid_options",
        reasonMessage: "Carat selection is required",
      });
      expect(items[2]).toMatchObject({
        available: false,
        reason: "invalid_options",
        reasonMessage: "Carat selection is not available",
      });
      expect(items[3]).toMatchObject({
        available: false,
        reason: "out_of_stock",
        unitPriceCents: 100000 - 15000,
      });
      expect(items[4]).toMatchObject({
        variantId: 999999,
        product: null,
        available: false,
        reason: "unavailable",
        unitPriceCents: 0,
      });
      expect(items[4].selectedOptions).toEqual([
        {
          kind: "CARAT",
          groupLabel: null,
          value: "1ct",
          label: "1ct",
          priceAdjustmentCents: 0,
        },
      ]);
    });

    it("rejects malformed engraving and unknown option kinds at the API boundary", async () => {
      const product = await configureAlpha();
      const variant = product.variants.find((v) => v.ringSize === "6")!;

      await request(app)
        .post("/api/cart/quote")
        .send({
          items: [{ variantId: variant.id, selectedOptions: YELLOW_10K_1CT, engravingText: "<b>hi</b>" }],
        })
        .expect(400);

      await request(app)
        .post("/api/cart/quote")
        .send({
          items: [{ variantId: variant.id, selectedOptions: YELLOW_10K_1CT, engravingText: "x".repeat(21) }],
        })
        .expect(400);

      await request(app)
        .post("/api/cart/quote")
        .send({
          items: [
            {
              variantId: variant.id,
              selectedOptions: [...YELLOW_10K_1CT, { kind: "FINISH", value: "MATTE" }],
            },
          ],
        })
        .expect(400);

      await request(app).post("/api/cart/quote").send({ items: [] }).expect(400);
    });
  });

  describe("orders with options and engraving", () => {
    it("snapshots selected options and engraving, charges the server price, and reserves stock", async () => {
      const product = await configureAlpha();
      await setEngravingPrice(2500);
      const variant = product.variants.find((v) => v.ringSize === "6")!;

      const res = await request(app)
        .post("/api/orders")
        .send(
          orderBody("idem_options_order_0001", [
            {
              variantId: variant.id,
              quantity: 2,
              selectedOptions: ROSE_18K_2CT,
              engravingText: "  A & J  ",
            },
          ])
        )
        .expect(201);

      const expectedUnit = 100000 + 5000 + 35000 + 120000 + 2500;
      const order = res.body.order;
      expect(order.subtotalCents).toBe(expectedUnit * 2);
      expect(order.totalCents).toBe(expectedUnit * 2);
      expect(res.body.payment.amountCents).toBe(expectedUnit * 2);
      expect(razorpay.calls[razorpay.calls.length - 1].body.amount).toBe(expectedUnit * 2);
      expect(order.items).toHaveLength(1);
      expect(order.items[0]).toMatchObject({
        productName: "Alpha Diamond Solitaire",
        ringSize: "6",
        unitPriceCents: expectedUnit,
        quantity: 2,
        lineTotalCents: expectedUnit * 2,
        engravingText: "A & J",
        engravingPriceCents: 2500,
      });
      expect(order.items[0].selectedOptions).toEqual([
        {
          kind: "METAL_COLOUR",
          groupLabel: "Metal colour",
          value: "ROSE_GOLD",
          label: "Rose gold",
          priceAdjustmentCents: 5000,
        },
        {
          kind: "PURITY",
          groupLabel: "Purity",
          value: "18K",
          label: "18K",
          priceAdjustmentCents: 35000,
        },
        {
          kind: "CARAT",
          groupLabel: "Carat",
          value: "2ct",
          label: "2ct",
          priceAdjustmentCents: 120000,
        },
      ]);

      const stocked = await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
      expect(stocked.stock).toBe(1);

      // The public order lookup exposes the same snapshot fields.
      const publicLookup = await request(app).get(`/api/orders/${order.orderNumber}`).expect(200);
      expect(publicLookup.body.order.items[0].engravingText).toBe("A & J");
      expect(publicLookup.body.order.items[0].selectedOptions).toEqual(order.items[0].selectedOptions);
    });

    it("keeps different configurations as separate lines and merges identical ones", async () => {
      const product = await configureAlpha();
      await setEngravingPrice(0);
      const variant = product.variants.find((v) => v.ringSize === "7")!;
      // Size 7 is out of stock in the seed; give it exactly enough stock for all four lines.
      await prisma.productVariant.update({ where: { id: variant.id }, data: { stock: 5 } });

      const res = await request(app)
        .post("/api/orders")
        .send(
          orderBody("idem_options_lines_001", [
            {
              variantId: variant.id,
              quantity: 1,
              selectedOptions: YELLOW_10K_1CT,
              engravingText: "A",
            },
            {
              variantId: variant.id,
              quantity: 2,
              selectedOptions: YELLOW_10K_1CT,
              engravingText: "A",
            },
            {
              variantId: variant.id,
              quantity: 1,
              selectedOptions: YELLOW_10K_1CT,
              engravingText: "B",
            },
            {
              variantId: variant.id,
              quantity: 1,
              // Same variant/engraving, different carat -> separate line.
              selectedOptions: [
                { kind: "METAL_COLOUR", value: "YELLOW_GOLD" },
                { kind: "PURITY", value: "10K" },
                { kind: "CARAT", value: "2ct" },
              ],
            },
          ])
        )
        .expect(201);

      const items = res.body.order.items;
      expect(items).toHaveLength(3);
      expect(
        items.map((i: { unitPriceCents: number; quantity: number; engravingText: string }) => ({
          unitPriceCents: i.unitPriceCents,
          quantity: i.quantity,
          engravingText: i.engravingText,
        }))
      ).toEqual(
        expect.arrayContaining([
          { unitPriceCents: 85000, quantity: 3, engravingText: "A" },
          { unitPriceCents: 85000, quantity: 1, engravingText: "B" },
          { unitPriceCents: 205000, quantity: 1, engravingText: null },
        ])
      );
      expect(res.body.order.subtotalCents).toBe(85000 * 3 + 85000 + 205000);

      const stocked = await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
      expect(stocked.stock).toBe(0);
    });

    it("checks stock across merged configurations and rejects missing, disabled, unknown or unexpected options", async () => {
      const product = await configureAlpha();
      await setEngravingPrice(0);
      const size6 = product.variants.find((v) => v.ringSize === "6")!; // stock 3

      // Two lines with the same configuration (qty 2 + 2) exceed stock 3 after merging.
      const overStock = await request(app)
        .post("/api/orders")
        .send(
          orderBody("idem_options_stock_001", [
            { variantId: size6.id, quantity: 2, selectedOptions: YELLOW_10K_1CT },
            { variantId: size6.id, quantity: 2, selectedOptions: YELLOW_10K_1CT },
          ])
        )
        .expect(409);
      expect(overStock.body.error).toMatch(/insufficient stock/i);
      expect(await prisma.order.count()).toBe(0);
      expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: size6.id } })).stock).toBe(3);

      // Disabled option.
      const disabled = await request(app)
        .post("/api/orders")
        .send(
          orderBody("idem_options_bad_00001", [
            {
              variantId: size6.id,
              quantity: 1,
              selectedOptions: [
                { kind: "METAL_COLOUR", value: "PLATINUM" },
                { kind: "PURITY", value: "18K" },
                { kind: "CARAT", value: "1ct" },
              ],
            },
          ])
        )
        .expect(400);
      expect(disabled.body.error).toBe("Metal colour selection is not available");

      // Missing required group.
      const missing = await request(app)
        .post("/api/orders")
        .send(
          orderBody("idem_options_bad_00002", [
            {
              variantId: size6.id,
              quantity: 1,
              selectedOptions: [{ kind: "METAL_COLOUR", value: "YELLOW_GOLD" }],
            },
          ])
        )
        .expect(400);
      expect(missing.body.error).toBe("Purity selection is required");

      // Option sent for a product without option groups (Beta).
      const beta = await prisma.product.findUniqueOrThrow({
        where: { slug: "beta-emerald-halo" },
        include: { variants: true },
      });
      const betaVariant = beta.variants.find((v) => v.ringSize === "5")!;
      const unexpected = await request(app)
        .post("/api/orders")
        .send(
          orderBody("idem_options_bad_00003", [
            {
              variantId: betaVariant.id,
              quantity: 1,
              selectedOptions: [{ kind: "METAL_COLOUR", value: "YELLOW_GOLD" }],
            },
          ])
        )
        .expect(400);
      expect(unexpected.body.error).toMatch(/not available for this product/i);

      // Invalid engraving characters are rejected at the schema boundary.
      await request(app)
        .post("/api/orders")
        .send(
          orderBody("idem_options_bad_00004", [
            {
              variantId: size6.id,
              quantity: 1,
              selectedOptions: YELLOW_10K_1CT,
              engravingText: "<3 & forever",
            },
          ])
        )
        .expect(400);
      await request(app)
        .post("/api/orders")
        .send(
          orderBody("idem_options_bad_00005", [
            {
              variantId: size6.id,
              quantity: 1,
              selectedOptions: YELLOW_10K_1CT,
              engravingText: "x".repeat(21),
            },
          ])
        )
        .expect(400);

      expect(await prisma.order.count()).toBe(0);
      expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: size6.id } })).stock).toBe(3);
    });

    it("keeps legacy order payloads working for products without options and supports engraving-only pricing", async () => {
      await setEngravingPrice(2500);
      const beta = await prisma.product.findUniqueOrThrow({
        where: { slug: "beta-emerald-halo" },
        include: { variants: true },
      });
      const variant = beta.variants.find((v) => v.ringSize === "5")!; // base 200000 - 500

      const legacy = await request(app)
        .post("/api/orders")
        .send(orderBody("idem_options_legacy_01", [{ variantId: variant.id, quantity: 1 }]))
        .expect(201);
      expect(legacy.body.order.items[0]).toMatchObject({
        unitPriceCents: 199500,
        selectedOptions: null,
        engravingText: null,
        engravingPriceCents: 0,
      });

      // Give Beta size 5 enough stock for both legacy payload orders.
      await prisma.productVariant.updateMany({
        where: { productId: beta.id, ringSize: "5" },
        data: { stock: 2 },
      });
      const engraved = await request(app)
        .post("/api/orders")
        .send(
          orderBody("idem_options_legacy_02", [
            { variantId: variant.id, quantity: 1, engravingText: "B & E" },
          ])
        )
        .expect(201);
      expect(engraved.body.order.items[0]).toMatchObject({
        unitPriceCents: 199500 + 2500,
        selectedOptions: null,
        engravingText: "B & E",
        engravingPriceCents: 2500,
      });
    });
  });

  describe("store settings for configurator", () => {
    it("serves defaults and persists engraving price, trust items and returns line", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();

      const defaultAdmin = await request(app)
        .get("/api/admin/settings")
        .set("Cookie", cookie)
        .expect(200);
      expect(defaultAdmin.body.settings).toMatchObject({
        engravingPriceCents: 0,
        engravingPriceDollars: "0.00",
        returnsLineText: "Easy returns \u2013 see our Returns policy",
        trustItems: [
          { icon: "shield", label: "Insured shipping to the USA", enabled: true },
          { icon: "receipt", label: "Duties shown at checkout", enabled: true },
          { icon: "hand", label: "Handcrafted in India", enabled: true },
          { icon: "lock", label: "Secure payment", enabled: true },
        ],
      });

      const defaultPublic = await request(app).get("/api/settings").expect(200);
      expect(defaultPublic.body.settings).toMatchObject({
        engravingPriceCents: 0,
        engravingPriceDollars: "0.00",
        returnsLineText: "Easy returns \u2013 see our Returns policy",
      });
      expect(defaultPublic.body.settings.trustItems).toHaveLength(4);
      expect(defaultPublic.body.settings.trustItems[0]).toEqual({
        icon: "shield",
        label: "Insured shipping to the USA",
      });

      const patch = (body: unknown) =>
        request(app)
          .patch("/api/admin/settings")
          .set("Cookie", cookie)
          .set("X-CSRF-Token", csrfToken)
          .send(body as object);

      const trustItems = [
        { icon: "truck", label: "Insured shipping to the USA", enabled: true },
        { icon: "receipt", label: "Duties included at checkout", enabled: false },
        { icon: "hand", label: "Handcrafted in India", enabled: true },
        { icon: "lock", label: "Secure payment", enabled: true },
      ];
      const saved = await patch({
        shippingFeeDollars: "0.00",
        importDutyPercent: "0",
        engravingPriceDollars: "25.00",
        trustItems,
        returnsLineText: "  Free returns within 30 days  ",
      }).expect(200);
      expect(saved.body.settings).toMatchObject({
        engravingPriceCents: 2500,
        engravingPriceDollars: "25.00",
        returnsLineText: "Free returns within 30 days",
        trustItems,
      });

      const publicSaved = await request(app).get("/api/settings").expect(200);
      expect(publicSaved.body.settings).toMatchObject({
        engravingPriceCents: 2500,
        engravingPriceDollars: "25.00",
        returnsLineText: "Free returns within 30 days",
      });
      expect(publicSaved.body.settings.trustItems).toEqual([
        { icon: "truck", label: "Insured shipping to the USA" },
        { icon: "hand", label: "Handcrafted in India" },
        { icon: "lock", label: "Secure payment" },
      ]);

      // Updating shipping rates alone preserves the configurator settings.
      const rateOnly = await patch({ shippingFeeDollars: "15.00", importDutyPercent: "5" }).expect(200);
      expect(rateOnly.body.settings).toMatchObject({
        shippingFeeCents: 1500,
        engravingPriceCents: 2500,
        returnsLineText: "Free returns within 30 days",
        trustItems,
      });
    });

    it("validates engraving price, trust items and returns line text", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const patch = (body: unknown) =>
        request(app)
          .patch("/api/admin/settings")
          .set("Cookie", cookie)
          .set("X-CSRF-Token", csrfToken)
          .send(body as object);

      const base = { shippingFeeDollars: "0.00", importDutyPercent: "0" };
      const validItems = [
        { icon: "shield", label: "Insured shipping", enabled: true },
        { icon: "receipt", label: "Duties included", enabled: true },
        { icon: "hand", label: "Handcrafted", enabled: true },
        { icon: "lock", label: "Secure payment", enabled: true },
      ];

      await patch({ ...base, engravingPriceDollars: "-1.00" }).expect(400);
      await patch({ ...base, engravingPriceDollars: "10.999" }).expect(400);
      await patch({ ...base, trustItems: validItems.slice(0, 3) }).expect(400);
      await patch({ ...base, trustItems: validItems.slice(0, 4).concat(validItems[0]) }).expect(400);
      await patch({
        ...base,
        trustItems: [{ ...validItems[0], icon: "star" }, ...validItems.slice(1)],
      }).expect(400);
      await patch({
        ...base,
        trustItems: [{ ...validItems[0], label: "   " }, ...validItems.slice(1)],
      }).expect(400);
      await patch({ ...base, returnsLineText: "   " }).expect(400);
      await patch({ ...base, returnsLineText: "x".repeat(201) }).expect(400);

      const unchanged = await prisma.storeSettings.findUniqueOrThrow({ where: { id: 1 } });
      expect(unchanged.engravingPriceCents).toBe(0);
      expect(unchanged.trustItems).toBeNull();
    });
  });

  describe("admin product management for options", () => {
    it("creates and updates option groups, image metal tags and dispatch fields", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const create = await request(app)
        .post("/api/admin/products")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send(adminProductPayload())
        .expect(201);

      const created = create.body.product;
      expect(created).toMatchObject({
        slug: "option-ring",
        madeToOrder: true,
        dispatchDays: 12,
      });
      expect(created.images).toEqual([
        { url: "/images/rings/alpha-diamond-solitaire-1.svg", altText: "Front", metal: "YELLOW_GOLD", sortOrder: 1 },
        { url: "/images/rings/alpha-diamond-solitaire-2.svg", altText: "Side", metal: null, sortOrder: 2 },
      ]);
      expect(created.optionGroups).toHaveLength(2);
      expect(created.optionGroups[0]).toMatchObject({
        kind: "METAL_COLOUR",
        label: "Metal colour",
        sortOrder: 1,
      });
      expect(created.optionGroups[0].options).toEqual([
        { value: "YELLOW_GOLD", label: "Yellow gold", priceAdjustment: 0, enabled: true, sortOrder: 1 },
        { value: "WHITE_GOLD", label: "White gold", priceAdjustment: 0, enabled: true, sortOrder: 2 },
        { value: "ROSE_GOLD", label: "Rose gold", priceAdjustment: 5000, enabled: false, sortOrder: 3 },
      ]);

      // Public view hides disabled options and groups with no enabled options.
      const publicCreated = await request(app).get("/api/products/option-ring").expect(200);
      expect(publicCreated.body.product.optionGroups).toHaveLength(2);
      expect(publicCreated.body.product.optionGroups[0].options.map((o: { value: string }) => o.value)).toEqual([
        "YELLOW_GOLD",
        "WHITE_GOLD",
      ]);
      expect(publicCreated.body.product.optionGroups[1].options.map((o: { value: string }) => o.value)).toEqual([
        "2ct",
      ]);
      expect(publicCreated.body.product.images[0].metal).toBe("YELLOW_GOLD");
      expect(publicCreated.body.product.madeToOrder).toBe(true);
      expect(publicCreated.body.product.dispatchDays).toBe(12);

      const patch = (body: unknown) =>
        request(app)
          .patch(`/api/admin/products/${created.id}`)
          .set("Cookie", cookie)
          .set("X-CSRF-Token", csrfToken)
          .send(body as object);

      // Update replaces option groups and image metal tags.
      const updated = await patch({
        madeToOrder: false,
        dispatchDays: 5,
        images: [
          { url: "/images/rings/alpha-diamond-solitaire-1.svg", altText: "Rose front", metal: "ROSE_GOLD" },
        ],
        optionGroups: [
          {
            kind: "PURITY",
            label: "Metal purity",
            options: [
              { value: "14K", label: "14K", priceAdjustmentDollars: "0.00", enabled: true },
              { value: "18K", label: "18K", priceAdjustmentDollars: "350.00", enabled: true },
            ],
          },
        ],
      }).expect(200);
      expect(updated.body.product).toMatchObject({ madeToOrder: false, dispatchDays: 5 });
      expect(updated.body.product.images).toEqual([
        { url: "/images/rings/alpha-diamond-solitaire-1.svg", altText: "Rose front", metal: "ROSE_GOLD", sortOrder: 1 },
      ]);
      expect(updated.body.product.optionGroups).toEqual([
        {
          kind: "PURITY",
          label: "Metal purity",
          sortOrder: 1,
          options: [
            { value: "14K", label: "14K", priceAdjustment: 0, enabled: true, sortOrder: 1 },
            { value: "18K", label: "18K", priceAdjustment: 35000, enabled: true, sortOrder: 2 },
          ],
        },
      ]);
      expect(
        await prisma.productOptionGroup.count({ where: { productId: created.id } })
      ).toBe(1);

      // Clearing option groups removes them from the public product.
      const cleared = await patch({ optionGroups: [] }).expect(200);
      expect(cleared.body.product.optionGroups).toEqual([]);
      expect(
        await prisma.productOption.findMany({
          where: { group: { productId: created.id } },
        })
      ).toEqual([]);
    });

    it("rejects invalid option configuration, negative totals and bad dispatch/image values", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const post = (body: unknown) =>
        request(app)
          .post("/api/admin/products")
          .set("Cookie", cookie)
          .set("X-CSRF-Token", csrfToken)
          .send(body as object);

      const negativeTotal = await post(
        adminProductPayload({
          basePriceDollars: "100.00",
          variants: [{ ringSize: "6", stock: 1, sku: "NEG-6", priceAdjustmentDollars: "0.00" }],
          optionGroups: [
            {
              kind: "PURITY",
              label: "Purity",
              options: [
                { value: "10K", label: "10K", priceAdjustmentDollars: "-150.00", enabled: true },
                { value: "14K", label: "14K", priceAdjustmentDollars: "0.00", enabled: true },
              ],
            },
          ],
        })
      ).expect(400);
      expect(negativeTotal.body.error).toMatch(/cannot be negative/i);

      // A negative option on a disabled option is ignored for the floor check.
      await post(
        adminProductPayload({
          basePriceDollars: "100.00",
          variants: [{ ringSize: "6", stock: 1, sku: "OK-6", priceAdjustmentDollars: "0.00" }],
          optionGroups: [
            {
              kind: "PURITY",
              label: "Purity",
              options: [
                { value: "10K", label: "10K", priceAdjustmentDollars: "-150.00", enabled: false },
                { value: "14K", label: "14K", priceAdjustmentDollars: "0.00", enabled: true },
              ],
            },
          ],
        })
      ).expect(201);

      const duplicateValues = await post(
        adminProductPayload({
          slug: "dup-values",
          optionGroups: [
            {
              kind: "PURITY",
              label: "Purity",
              options: [
                { value: "14K", label: "14K", priceAdjustmentDollars: "0.00" },
                { value: "14k", label: "14K again", priceAdjustmentDollars: "0.00" },
              ],
            },
          ],
        })
      ).expect(400);
      expect(duplicateValues.body.error).toBe("Invalid request");

      await post(
        adminProductPayload({
          slug: "dup-kinds",
          optionGroups: [
            {
              kind: "PURITY",
              label: "Purity",
              options: [{ value: "14K", label: "14K", priceAdjustmentDollars: "0.00" }],
            },
            {
              kind: "PURITY",
              label: "Purity again",
              options: [{ value: "18K", label: "18K", priceAdjustmentDollars: "0.00" }],
            },
          ],
        })
      ).expect(400);

      await post(adminProductPayload({ slug: "empty-options", optionGroups: [
        { kind: "PURITY", label: "Purity", options: [] },
      ] })).expect(400);

      await post(adminProductPayload({ slug: "bad-metal-image", images: [
        { url: "/images/rings/alpha-diamond-solitaire-1.svg", altText: "Front", metal: "WOOD" },
      ] })).expect(400);

      await post(adminProductPayload({ slug: "bad-dispatch", dispatchDays: 0 })).expect(400);
      await post(adminProductPayload({ slug: "bad-dispatch-2", dispatchDays: 91 })).expect(400);
      await post(adminProductPayload({ slug: "bad-dispatch-3", dispatchDays: 3.5 })).expect(400);

      // None of the invalid requests created a product.
      const slugs = (
        await prisma.product.findMany({
          where: {
            slug: {
              in: ["dup-values", "dup-kinds", "empty-options", "bad-metal-image", "bad-dispatch", "bad-dispatch-2", "bad-dispatch-3"],
            },
          },
        })
      ).map((p) => p.slug);
      expect(slugs).toEqual([]);
    });
  });
});
