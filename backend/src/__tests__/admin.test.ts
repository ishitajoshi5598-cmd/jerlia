import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { spawnSync } from "child_process";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import sharp from "sharp";
import { resetAndSeedTestDb, disconnectTestDb, prisma } from "./helpers";
import { resetLoginRateLimit } from "../lib/loginRateLimit";
import { resetOrderRateLimit } from "../lib/orderRateLimit";
import { financialYearLabel } from "../lib/invoiceNumbering";
import {
  clearTestPaymentEnv,
  installMockRazorpayFetch,
  paymentSignature,
  setTestPaymentEnv,
} from "./razorpayTestUtils";

let app: import("express").Express;
let uploadDir: string;
let razorpay: ReturnType<typeof installMockRazorpayFetch>;

const ADMIN_EMAIL = "admin@example.com";
const ADMIN_PASSWORD = "TestAdminPass123!";
const ADMIN_PASSWORD_HASH = bcrypt.hashSync(ADMIN_PASSWORD, 4);

const TEST_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZKxkAAAAASUVORK5CYII=",
  "base64"
);
const TEST_JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9]);
const TEST_WEBP = Buffer.concat([
  Buffer.from("RIFF"),
  Buffer.from([0x1a, 0x00, 0x00, 0x00]),
  Buffer.from("WEBPVP8 "),
  Buffer.alloc(14),
]);

function cookieHeaderFrom(res: request.Response): { rawSetCookie: string; cookie: string } {
  const setCookie = res.headers["set-cookie"];
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [String(setCookie)] : [];
  const rawSetCookie = list.find((c) => c.startsWith("jerlia_admin_session="));
  if (!rawSetCookie) throw new Error("Expected admin session cookie");
  return { rawSetCookie, cookie: rawSetCookie.split(";")[0] };
}

async function loginAsAdmin(email = ADMIN_EMAIL, password = ADMIN_PASSWORD) {
  const res = await request(app).post("/api/admin/auth/login").send({ email, password });
  expect(res.status).toBe(200);
  const { rawSetCookie, cookie } = cookieHeaderFrom(res);
  return { cookie, rawSetCookie, csrfToken: res.body.csrfToken as string, res };
}

async function getVariant(slug: string, ringSize: string) {
  const product = await prisma.product.findUnique({ where: { slug }, include: { variants: true } });
  if (!product) throw new Error(`missing product ${slug}`);
  const variant = product.variants.find((v: { ringSize: string }) => v.ringSize === ringSize);
  if (!variant) throw new Error(`missing variant ${slug} ${ringSize}`);
  return { product, variant };
}

function orderBody(
  variantId: number,
  quantity: number,
  idempotencyKey: string,
  customerOverrides: Record<string, string> = {}
) {
  return {
    idempotencyKey,
    paymentMethod: "RAZORPAY",
    customer: {
      name: "Jane Doe",
      email: "jane@example.com",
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
  const { variant } = await getVariant(slug, ringSize);
  const res = await request(app)
    .post("/api/orders")
    .send(orderBody(variant.id, quantity, idempotencyKey, customerOverrides))
    .expect(201);
  return {
    order: res.body.order,
    payment: res.body.payment as { razorpayOrderId: string; amountCents: number },
    variant,
  };
}

async function placeOrder(
  slug: string,
  ringSize: string,
  quantity: number,
  idempotencyKey: string,
  customerOverrides: Record<string, string> = {}
) {
  const { order, payment, variant } = await placeUnpaidOrder(
    slug,
    ringSize,
    quantity,
    idempotencyKey,
    customerOverrides
  );
  const paymentId = `pay_test_${idempotencyKey.slice(-18)}`;
  const verified = await request(app)
    .post(`/api/orders/${order.orderNumber}/payment/verify`)
    .send({
      razorpay_payment_id: paymentId,
      razorpay_order_id: payment.razorpayOrderId,
      razorpay_signature: paymentSignature(payment.razorpayOrderId, paymentId),
    })
    .expect(200);
  return { order: verified.body.order, variant, payment };
}

async function transitionFulfillment(
  orderNumber: string,
  cookie: string,
  csrfToken: string,
  toStatus: "PLACED" | "ACCEPTED" | "IN_PRODUCTION" | "QUALITY_CHECK" | "READY_TO_SHIP" | "SHIPPED" | "DELIVERED" | "ON_HOLD" | "CANCELLED" | "RETURN_REQUESTED" | "RETURNED" | "REFUNDED",
  extra: Record<string, unknown> = {}
) {
  const current = await prisma.order.findUniqueOrThrow({ where: { orderNumber } });
  return request(app)
    .post(`/api/admin/orders/${orderNumber}/fulfillment`)
    .set("Cookie", cookie)
    .set("X-CSRF-Token", csrfToken)
    .send({ toStatus, version: current.version, ...extra });
}

function productPayload(overrides: Record<string, unknown> = {}) {
  return {
    name: "Admin Test Ring",
    slug: "admin-test-ring",
    description: "A ring created through the admin panel.",
    basePriceDollars: "1250.50",
    metal: "YELLOW_GOLD",
    purity: "18K",
    stone: "DIAMOND",
    style: "SOLITAIRE",
    weightGrams: "3.25",
    isFeatured: false,
    isActive: true,
    images: [],
    variants: [
      { ringSize: "5", stock: 4, sku: "ADMIN-TEST-5", priceAdjustmentDollars: "-50.25" },
      { ringSize: "6", stock: 0, sku: "ADMIN-TEST-6", priceAdjustmentDollars: "" },
    ],
    ...overrides,
  };
}

describe("Admin panel API", () => {
  beforeAll(async () => {
    uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), "jerlia-uploads-"));
    process.env.UPLOAD_DIR = uploadDir;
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
    delete process.env.UPLOAD_DIR;
    await fs.rm(uploadDir, { recursive: true, force: true });
    clearTestPaymentEnv();
    vi.unstubAllGlobals();
    await disconnectTestDb();
  });

  describe("authentication and access control", () => {
    it("blocks logged-out users from every admin endpoint", async () => {
      const orderNumber = "JER-0123456789ABCDEF";
      const checks = [
        request(app).get("/api/admin/auth/me"),
        request(app).post("/api/admin/auth/logout"),
        request(app).get("/api/admin/products"),
        request(app).post("/api/admin/products").send(productPayload()),
        request(app).get("/api/admin/products/1"),
        request(app).patch("/api/admin/products/1").send({ isActive: false }),
        request(app).post("/api/admin/products/1/deactivate"),
        request(app).get("/api/admin/orders"),
        request(app).get(`/api/admin/orders/${orderNumber}`),
        request(app).get(`/api/admin/orders/${orderNumber}/invoice`),
        request(app).patch(`/api/admin/orders/${orderNumber}/status`).send({ status: "CONFIRMED" }),
        request(app).post(`/api/admin/orders/${orderNumber}/emails/1/retry`),
        request(app).get("/api/admin/settings"),
        request(app).patch("/api/admin/settings").send({ shippingFeeDollars: "10.00", importDutyPercent: "5" }),
        request(app).get("/api/admin/policies"),
        request(app).patch("/api/admin/policies/shipping").send({ title: "Shipping policy" }),
        request(app).post("/api/admin/uploads"),
      ];

      const responses = await Promise.all(checks);
      for (const res of responses) {
        expect(res.status).toBe(401);
        expect(res.body.error).toBe("Authentication required");
      }
    });

    it("rejects an unknown or tampered session cookie", async () => {
      const res = await request(app)
        .get("/api/admin/products")
        .set("Cookie", "jerlia_admin_session=not-a-real-token")
        .expect(401);
      expect(res.body.error).toBe("Authentication required");
    });

    it("logs in with a hashed password, sets a secure-compatible cookie, and logs out", async () => {
      const stored = await prisma.adminUser.findUnique({ where: { email: ADMIN_EMAIL } });
      expect(stored?.passwordHash).not.toBe(ADMIN_PASSWORD);
      expect(bcrypt.compareSync(ADMIN_PASSWORD, stored!.passwordHash)).toBe(true);

      const { cookie, rawSetCookie, csrfToken } = await loginAsAdmin();
      expect(rawSetCookie).toMatch(/HttpOnly/i);
      expect(rawSetCookie).toMatch(/SameSite=Lax/i);
      expect(rawSetCookie).toMatch(/Path=\//i);
      expect(rawSetCookie).toMatch(/Expires=/i);
      expect(rawSetCookie).not.toMatch(/;\s*Secure/i);

      const session = await prisma.adminSession.findFirst();
      const hours = (session!.expiresAt.getTime() - Date.now()) / (60 * 60 * 1000);
      expect(hours).toBeGreaterThan(7.5);
      expect(hours).toBeLessThanOrEqual(8.1);

      const me = await request(app).get("/api/admin/auth/me").set("Cookie", cookie).expect(200);
      expect(me.body.admin.email).toBe(ADMIN_EMAIL);
      expect(me.body.csrfToken).toBe(csrfToken);

      // Logout requires CSRF; without it the session stays alive.
      await request(app).post("/api/admin/auth/logout").set("Cookie", cookie).expect(403);
      await request(app).get("/api/admin/auth/me").set("Cookie", cookie).expect(200);

      const logout = await request(app)
        .post("/api/admin/auth/logout")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .expect(204);
      expect(logout.headers["set-cookie"]?.[0]).toMatch(/jerlia_admin_session=;/);

      // Even a replayed old cookie can no longer authenticate.
      await request(app).get("/api/admin/auth/me").set("Cookie", cookie).expect(401);
    });

    it("marks the session cookie Secure in production", async () => {
      const previous = process.env.NODE_ENV;
      process.env.NODE_ENV = "production";
      try {
        const res = await request(app)
          .post("/api/admin/auth/login")
          .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD })
          .expect(200);
        const { rawSetCookie } = cookieHeaderFrom(res);
        expect(rawSetCookie).toMatch(/;\s*Secure/i);
        expect(rawSetCookie).toMatch(/HttpOnly/i);
        expect(rawSetCookie).toMatch(/SameSite=Lax/i);
      } finally {
        process.env.NODE_ENV = previous;
      }
    });

    it("returns the same error for a wrong email and a wrong password", async () => {
      const wrongEmail = await request(app)
        .post("/api/admin/auth/login")
        .send({ email: "nobody@example.com", password: ADMIN_PASSWORD })
        .expect(401);
      const wrongPassword = await request(app)
        .post("/api/admin/auth/login")
        .send({ email: ADMIN_EMAIL, password: "wrong-password" })
        .expect(401);

      expect(wrongEmail.body).toEqual({ error: "Invalid email or password" });
      expect(wrongPassword.body).toEqual(wrongEmail.body);

      const invalid = await request(app)
        .post("/api/admin/auth/login")
        .send({ email: "not-an-email", password: "x" })
        .expect(400);
      expect(invalid.body.error).toBe("Invalid request");
    });

    it("rate-limits failed logins and blocks further attempts", async () => {
      for (let i = 0; i < 5; i += 1) {
        const res = await request(app)
          .post("/api/admin/auth/login")
          .send({ email: ADMIN_EMAIL, password: "wrong-password" });
        expect(res.status).toBe(401);
      }

      const blocked = await request(app)
        .post("/api/admin/auth/login")
        .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
      expect(blocked.status).toBe(429);
      expect(blocked.headers["retry-after"]).toBeDefined();
      expect(blocked.body.error).toMatch(/too many login attempts/i);
    });

    it("clears failed login attempts after a successful login", async () => {
      for (let i = 0; i < 4; i += 1) {
        await request(app)
          .post("/api/admin/auth/login")
          .send({ email: ADMIN_EMAIL, password: "wrong-password" })
          .expect(401);
      }
      await loginAsAdmin();

      for (let i = 0; i < 4; i += 1) {
        await request(app)
          .post("/api/admin/auth/login")
          .send({ email: ADMIN_EMAIL, password: "wrong-password" })
          .expect(401);
      }
      await loginAsAdmin();
    });

    it("rejects admin mutations without a valid CSRF token", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const payload = productPayload({ slug: "csrf-test-ring", variants: [
        { ringSize: "5", stock: 1, sku: "CSRF-TEST-5", priceAdjustmentDollars: "0" },
      ] });

      const noToken = await request(app)
        .post("/api/admin/products")
        .set("Cookie", cookie)
        .send(payload)
        .expect(403);
      expect(noToken.body.error).toBe("Invalid CSRF token");

      const badToken = await request(app)
        .post("/api/admin/products")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", "wrong-token")
        .send(payload)
        .expect(403);
      expect(badToken.body.error).toBe("Invalid CSRF token");

      const ok = await request(app)
        .post("/api/admin/products")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send(payload)
        .expect(201);
      expect(ok.body.product.slug).toBe("csrf-test-ring");
    });
  });

  describe("admin account creation script", () => {
    it("creates an admin from env vars without printing the password", async () => {
      const email = "ScriptAdmin@Example.com";
      const password = "VerySecretPass987!";
      const result = spawnSync("npx", ["tsx", "prisma/create-admin.ts"], {
        cwd: process.cwd(),
        env: {
          ...process.env,
          DATABASE_URL: process.env.DATABASE_URL,
          ADMIN_EMAIL: email,
          ADMIN_PASSWORD: password,
        },
        encoding: "utf8",
      });

      expect(result.status).toBe(0);
      expect(result.stdout).toContain(email.toLowerCase());
      expect(result.stdout).not.toContain(password);
      expect(result.stderr).not.toContain(password);
      expect(result.stdout).not.toContain("$2");

      const created = await prisma.adminUser.findUnique({ where: { email: email.toLowerCase() } });
      expect(created).not.toBeNull();
      expect(created!.passwordHash).not.toBe(password);
      expect(bcrypt.compareSync(password, created!.passwordHash)).toBe(true);

      const login = await loginAsAdmin(email.toLowerCase(), password);
      expect(login.csrfToken).toBeTruthy();
    });

    it("fails without creating an account when env vars are missing", async () => {
      const result = spawnSync("npx", ["tsx", "prisma/create-admin.ts"], {
        cwd: process.cwd(),
        env: {
          ...process.env,
          DATABASE_URL: process.env.DATABASE_URL,
          ADMIN_EMAIL: "",
          ADMIN_PASSWORD: "",
        },
        encoding: "utf8",
      });

      expect(result.status).toBe(1);
      expect(result.stdout).not.toMatch(/@/);
      expect(result.stderr).toMatch(/ADMIN_EMAIL|ADMIN_PASSWORD/);
    });
  });

  describe("products", () => {
    it("lists, searches, and returns product details", async () => {
      const { cookie } = await loginAsAdmin();

      const all = await request(app).get("/api/admin/products").set("Cookie", cookie).expect(200);
      expect(all.body.total).toBe(4); // includes the inactive seeded product
      expect(all.body.items).toHaveLength(4);

      const search = await request(app)
        .get("/api/admin/products?search=TEST-BETA-7")
        .set("Cookie", cookie)
        .expect(200);
      expect(search.body.total).toBe(1);
      expect(search.body.items[0].slug).toBe("beta-emerald-halo");

      const detail = await request(app)
        .get(`/api/admin/products/${all.body.items[0].id}`)
        .set("Cookie", cookie)
        .expect(200);
      expect(detail.body.product.variants.length).toBeGreaterThan(0);

      const missing = await request(app).get("/api/admin/products/999999").set("Cookie", cookie).expect(404);
      expect(missing.body.error).toBe("Product not found");

      await request(app).get("/api/admin/products?page=0").set("Cookie", cookie).expect(400);
    });

    it("creates a product with dollar inputs stored as integer cents", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const res = await request(app)
        .post("/api/admin/products")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send(productPayload())
        .expect(201);

      const product = res.body.product;
      expect(product.basePrice).toBe(125050);
      expect(product.hsCode).toBe("7113");
      expect(Number(product.weightGrams)).toBe(3.25);
      expect(product.variants).toHaveLength(2);
      const size5 = product.variants.find((v: { ringSize: string }) => v.ringSize === "5");
      const size6 = product.variants.find((v: { ringSize: string }) => v.ringSize === "6");
      expect(size5).toMatchObject({ stock: 4, sku: "ADMIN-TEST-5", priceAdjustment: -5025 });
      expect(size6).toMatchObject({ stock: 0, sku: "ADMIN-TEST-6", priceAdjustment: null });

      // Stored as integer cents in the database.
      const stored = await prisma.product.findUnique({ where: { slug: "admin-test-ring" }, include: { variants: true } });
      expect(stored?.basePrice).toBe(125050);
      expect(stored?.onHandImageUrl).toBeNull();
      expect(stored?.badge).toBeNull();
      expect(stored?.compareAtPrice).toBeNull();
      expect(stored?.variants.find((v: { ringSize: string }) => v.ringSize === "5")?.priceAdjustment).toBe(-5025);

      // Visible on the public shop.
      const publicRes = await request(app).get("/api/products/admin-test-ring").expect(200);
      expect(publicRes.body.product.basePrice).toBe(125050);

      // Duplicate slug and duplicate SKU are rejected.
      await request(app)
        .post("/api/admin/products")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send(productPayload())
        .expect(409);
      await request(app)
        .post("/api/admin/products")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send(
          productPayload({
            slug: "admin-test-ring-two",
            variants: [{ ringSize: "5", stock: 1, sku: "ADMIN-TEST-5", priceAdjustmentDollars: "0" }],
          })
        )
        .expect(409);
    });

    it("stores optional on-hand image, badge and compare-at price with validation", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const post = (body: unknown) =>
        request(app)
          .post("/api/admin/products")
          .set("Cookie", cookie)
          .set("X-CSRF-Token", csrfToken)
          .send(body as object);

      // Compare-at must be strictly higher than the selling price, and URLs/badges are validated.
      await post(productPayload({ slug: "bad-compare-low", compareAtPriceDollars: "1000.00" })).expect(400);
      await post(productPayload({ slug: "bad-compare-equal", compareAtPriceDollars: "1250.50" })).expect(400);
      await post(productPayload({ slug: "bad-compare-text", compareAtPriceDollars: "abc" })).expect(400);
      await post(productPayload({ slug: "bad-onhand-url", onHandImageUrl: "https://example.com/ring.jpg" })).expect(400);
      await post(productPayload({ slug: "bad-onhand-path", onHandImageUrl: "/uploads/../secret.jpg" })).expect(400);
      await post(productPayload({ slug: "bad-video-url", videoUrl: "https://example.com/ring.mp4" })).expect(400);
      await post(productPayload({ slug: "bad-video-type", videoUrl: "/uploads/ring.exe" })).expect(400);
      await post(productPayload({ slug: "bad-badge", badge: "SALE" })).expect(400);

      const created = await post(
        productPayload({
          slug: "gallery-fields-ring",
          onHandImageUrl: "/uploads/on-hand.jpg",
          badge: "BEST_SELLER",
          compareAtPriceDollars: "1500.00",
        })
      ).expect(201);
      expect(created.body.product).toMatchObject({
        onHandImageUrl: "/uploads/on-hand.jpg",
        badge: "BEST_SELLER",
        compareAtPrice: 150000,
      });

      // Public product and list responses expose the real fields.
      const publicDetail = await request(app).get("/api/products/gallery-fields-ring").expect(200);
      expect(publicDetail.body.product).toMatchObject({
        onHandImageUrl: "/uploads/on-hand.jpg",
        badge: "BEST_SELLER",
        compareAtPrice: 150000,
      });
      const publicList = await request(app).get("/api/products?search=Admin%20Test%20Ring").expect(200);
      expect(publicList.body.items[0]).toMatchObject({
        badge: "BEST_SELLER",
        compareAtPrice: 150000,
      });
      expect(publicList.body.items[0].onHandImageUrl).toBe("/uploads/on-hand.jpg");

      const id = created.body.product.id as number;
      const patchProduct = (body: unknown) =>
        request(app)
          .patch(`/api/admin/products/${id}`)
          .set("Cookie", cookie)
          .set("X-CSRF-Token", csrfToken)
          .send(body as object);

      // Raising the base price to or above the stored compare-at price is rejected.
      await patchProduct({ basePriceDollars: "1500.00" }).expect(400);
      await patchProduct({ basePriceDollars: "1400.00" }).expect(200);

      const updated = await patchProduct({
        badge: "LIMITED",
        compareAtPriceDollars: "1600.00",
        onHandImageUrl: "/uploads/on-hand-2.png",
      }).expect(200);
      expect(updated.body.product).toMatchObject({
        basePrice: 140000,
        compareAtPrice: 160000,
        badge: "LIMITED",
        onHandImageUrl: "/uploads/on-hand-2.png",
      });

      await patchProduct({ onHandImageUrl: "//evil.example/x.jpg" }).expect(400);
      await patchProduct({ videoUrl: "/uploads/spin.mp4" }).expect(200);
      const withVideo = await prisma.product.findFirst({ where: { videoUrl: "/uploads/spin.mp4" } });
      expect(withVideo).not.toBeNull();
      await patchProduct({ videoUrl: "/uploads/spin.jpg" }).expect(400);
      await patchProduct({ videoUrl: null }).expect(200);
      await patchProduct({ badge: "SALE" }).expect(400);

      // Extra detail boxes keep their order, are public, and can be cleared.
      const boxes = [
        { title: "Stone origin", text: "Grown in a laboratory." },
        { title: "Packaging", text: "Arrives in a ring box." },
      ];
      const withBoxes = await patchProduct({ detailBoxes: boxes }).expect(200);
      expect(withBoxes.body.product.detailBoxes).toEqual(boxes);
      const boxedDetail = await request(app)
        .get(`/api/products/${withBoxes.body.product.slug}`)
        .expect(200);
      expect(boxedDetail.body.product.detailBoxes).toEqual(boxes);
      // Leaving the field out changes nothing.
      const untouched = await patchProduct({ badge: "NEW" }).expect(200);
      expect(untouched.body.product.detailBoxes).toEqual(boxes);
      await patchProduct({ detailBoxes: [{ title: "", text: "x" }] }).expect(400);
      await patchProduct({ detailBoxes: [{ title: "x", text: " " }] }).expect(400);
      await patchProduct({ detailBoxes: Array(11).fill(boxes[0]) }).expect(400);
      const noBoxes = await patchProduct({ detailBoxes: [] }).expect(200);
      expect(noBoxes.body.product.detailBoxes).toEqual([]);

      // Explicit nulls clear optional fields.
      const cleared = await patchProduct({
        onHandImageUrl: null,
        badge: null,
        compareAtPriceDollars: null,
      }).expect(200);
      expect(cleared.body.product).toMatchObject({
        onHandImageUrl: null,
        badge: null,
        compareAtPrice: null,
      });

      // Empty strings are also treated as clearing the fields.
      const clearedAgain = await patchProduct({
        onHandImageUrl: "",
        badge: "",
        compareAtPriceDollars: "",
      }).expect(200);
      expect(clearedAgain.body.product).toMatchObject({
        onHandImageUrl: null,
        badge: null,
        compareAtPrice: null,
      });
    });

    it("stores and clears the optional diamond shape with enum validation", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const post = (body: unknown) =>
        request(app)
          .post("/api/admin/products")
          .set("Cookie", cookie)
          .set("X-CSRF-Token", csrfToken)
          .send(body as object);

      await post(productPayload({ slug: "bad-shape-ring", shape: "HEART" })).expect(400);
      await post(productPayload({ slug: "bad-shape-case", shape: "round" })).expect(400);

      // Shape is optional: omitting it stores null.
      const noShape = await post(
        productPayload({
          slug: "no-shape-ring",
          variants: [{ ringSize: "5", stock: 1, sku: "NO-SHAPE-5", priceAdjustmentDollars: "0" }],
        })
      ).expect(201);
      expect(noShape.body.product.shape).toBeNull();

      const created = await post(
        productPayload({
          slug: "shape-fields-ring",
          shape: "ELONGATED_CUSHION",
          variants: [{ ringSize: "5", stock: 1, sku: "SHAPE-FIELDS-5", priceAdjustmentDollars: "0" }],
        })
      ).expect(201);
      expect(created.body.product.shape).toBe("ELONGATED_CUSHION");

      // Public detail, list, and ?shape= filter expose the stored value.
      const publicDetail = await request(app).get("/api/products/shape-fields-ring").expect(200);
      expect(publicDetail.body.product.shape).toBe("ELONGATED_CUSHION");
      const publicList = await request(app)
        .get("/api/products?shape=ELONGATED_CUSHION")
        .expect(200);
      expect(publicList.body.total).toBe(1);
      expect(publicList.body.items[0].slug).toBe("shape-fields-ring");

      const id = created.body.product.id as number;
      const patchProduct = (body: unknown) =>
        request(app)
          .patch(`/api/admin/products/${id}`)
          .set("Cookie", cookie)
          .set("X-CSRF-Token", csrfToken)
          .send(body as object);

      const updated = await patchProduct({ shape: "TOI_ET_MOI" }).expect(200);
      expect(updated.body.product.shape).toBe("TOI_ET_MOI");
      await patchProduct({ shape: "HEART" }).expect(400);

      // Empty strings and explicit nulls clear the optional shape.
      const clearedByString = await patchProduct({ shape: "" }).expect(200);
      expect(clearedByString.body.product.shape).toBeNull();
      await patchProduct({ shape: "PRINCESS" }).expect(200);
      const clearedByNull = await patchProduct({ shape: null }).expect(200);
      expect(clearedByNull.body.product.shape).toBeNull();
    });

    it("persists image order and treats the first image as the main image", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const images = [
        { url: "/images/rings/alpha-diamond-solitaire-1.svg", altText: "Front view" },
        { url: "/images/rings/alpha-diamond-solitaire-2.svg", altText: "Side view" },
        { url: "/images/rings/beta-emerald-halo-1.svg", altText: "Detail view" },
      ];

      const created = await request(app)
        .post("/api/admin/products")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send(
          productPayload({
            name: "Image Order Ring",
            slug: "image-order-ring",
            images,
            variants: [{ ringSize: "6", stock: 1, sku: "IMAGE-ORDER-6", priceAdjustmentDollars: "0" }],
          })
        )
        .expect(201);
      const product = created.body.product;
      expect(product.images.map((img: { url: string }) => img.url)).toEqual(images.map((img: { url: string }) => img.url));
      expect(product.images.map((img: { sortOrder: number }) => img.sortOrder)).toEqual([1, 2, 3]);

      // Reordering the array (with the third image first) changes the stored
      // sort order and makes the first image the main image everywhere.
      const reordered = [
        { ...images[2], altText: "New main view" },
        { ...images[0], altText: "Front view" },
        { ...images[1], altText: "Side view" },
      ];
      const patchProduct = (body: unknown) =>
        request(app)
          .patch(`/api/admin/products/${product.id}`)
          .set("Cookie", cookie)
          .set("X-CSRF-Token", csrfToken)
          .send(body as object);

      const updated = await patchProduct({ images: reordered }).expect(200);
      expect(updated.body.product.images).toEqual(
        reordered.map((img, index) => ({ ...img, metal: null, sortOrder: index + 1 }))
      );

      const adminGet = await request(app)
        .get(`/api/admin/products/${product.id}`)
        .set("Cookie", cookie)
        .expect(200);
      expect(adminGet.body.product.images[0]).toEqual({ ...reordered[0], metal: null, sortOrder: 1 });

      const publicDetail = await request(app).get("/api/products/image-order-ring").expect(200);
      expect(publicDetail.body.product.images).toEqual(
        reordered.map((img, index) => ({ ...img, metal: null, sortOrder: index + 1 }))
      );
      const publicList = await request(app).get("/api/products?search=Image+Order+Ring").expect(200);
      expect(publicList.body.total).toBe(1);
      expect(publicList.body.items[0].images[0].altText).toBe("New main view");

      // Removing the main image renumbers the remaining images from 1.
      const trimmed = await patchProduct({ images: [reordered[1], reordered[2]] }).expect(200);
      expect(trimmed.body.product.images).toEqual([
        { ...reordered[1], metal: null, sortOrder: 1 },
        { ...reordered[2], metal: null, sortOrder: 2 },
      ]);
      await patchProduct({ images: [{ url: "https://evil.example/x.jpg", altText: "Bad" }] }).expect(400);
    });

    it("rejects invalid prices and malformed product input", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const post = (body: unknown) =>
        request(app)
          .post("/api/admin/products")
          .set("Cookie", cookie)
          .set("X-CSRF-Token", csrfToken)
          .send(body as object);

      const tooPrecise = await post(productPayload({ basePriceDollars: "10.999" })).expect(400);
      expect(tooPrecise.body.error).toBe("Invalid request");
      await post(productPayload({ basePriceDollars: "-1.00" })).expect(400);
      await post(productPayload({ basePriceDollars: "abc" })).expect(400);

      const negativeTotal = await post(
        productPayload({
          basePriceDollars: "10.00",
          variants: [{ ringSize: "5", stock: 1, sku: "NEG-TOTAL-5", priceAdjustmentDollars: "-11.00" }],
        })
      ).expect(400);
      expect(negativeTotal.body.error).toMatch(/cannot be negative/i);

      await post(productPayload({ slug: "Bad Slug" })).expect(400);
      await post(productPayload({ hsCode: "12" })).expect(400);
      await post(productPayload({ hsCode: "7113ABC" })).expect(400);
      await post(
        productPayload({
          variants: [
            { ringSize: "5", stock: 1, sku: "DUP-SIZE-5", priceAdjustmentDollars: "0" },
            { ringSize: "5", stock: 2, sku: "DUP-SIZE-5B", priceAdjustmentDollars: "0" },
          ],
        })
      ).expect(400);
      await post(productPayload({ variants: [] })).expect(400);

      expect(await prisma.product.count({ where: { slug: "admin-test-ring" } })).toBe(0);
    });

    it("edits product details, stock, SKU, and size price adjustments", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const created = await request(app)
        .post("/api/admin/products")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send(productPayload())
        .expect(201);
      const product = created.body.product;
      const v5 = product.variants.find((v: { ringSize: string }) => v.ringSize === "5");
      const v6 = product.variants.find((v: { ringSize: string }) => v.ringSize === "6");

      const res = await request(app)
        .patch(`/api/admin/products/${product.id}`)
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send({
          name: "Admin Test Ring Updated",
          basePriceDollars: "1300.00",
          hsCode: "71131910",
          variants: [
            { id: v5.id, ringSize: "5", stock: 9, sku: "ADMIN-TEST-5B", priceAdjustmentDollars: "12.34" },
            { id: v6.id, ringSize: "6", stock: 2, sku: "ADMIN-TEST-6", priceAdjustmentDollars: "0" },
            { ringSize: "7", stock: 3, sku: "ADMIN-TEST-7", priceAdjustmentDollars: "-10.00" },
          ],
        })
        .expect(200);

      const updated = res.body.product;
      expect(updated.name).toBe("Admin Test Ring Updated");
      expect(updated.basePrice).toBe(130000);
      expect(updated.hsCode).toBe("71131910");
      expect(updated.variants).toHaveLength(3);
      const updated5 = updated.variants.find((v: { ringSize: string }) => v.ringSize === "5");
      const updated6 = updated.variants.find((v: { ringSize: string }) => v.ringSize === "6");
      const updated7 = updated.variants.find((v: { ringSize: string }) => v.ringSize === "7");
      expect(updated5).toMatchObject({ id: v5.id, stock: 9, sku: "ADMIN-TEST-5B", priceAdjustment: 1234 });
      expect(updated6).toMatchObject({ id: v6.id, stock: 2, sku: "ADMIN-TEST-6", priceAdjustment: null });
      expect(updated7).toMatchObject({ stock: 3, sku: "ADMIN-TEST-7", priceAdjustment: -1000 });

      await request(app)
        .patch(`/api/admin/products/${product.id}`)
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send({})
        .expect(400);

      await request(app)
        .patch(`/api/admin/products/${product.id}`)
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send({ variants: [{ ringSize: "7", stock: 1, sku: "ADMIN-TEST-5B", priceAdjustmentDollars: "0" }] })
        .expect(409);
    });

    it("deactivates and reactivates a product, and never hard-deletes products with orders", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const alpha = await prisma.product.findUniqueOrThrow({ where: { slug: "alpha-diamond-solitaire" } });

      // Place an order for Alpha, then deactivate it.
      const { order } = await placeOrder("alpha-diamond-solitaire", "5", 1, "idem_admin_prod_000001");

      const deactivated = await request(app)
        .post(`/api/admin/products/${alpha.id}/deactivate`)
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .expect(200);
      expect(deactivated.body.product.isActive).toBe(false);

      await request(app).get("/api/products/alpha-diamond-solitaire").expect(404);
      const adminGet = await request(app).get(`/api/admin/products/${alpha.id}`).set("Cookie", cookie).expect(200);
      expect(adminGet.body.product.isActive).toBe(false);

      // Existing orders remain intact and visible.
      const orderDetail = await request(app)
        .get(`/api/admin/orders/${order.orderNumber}`)
        .set("Cookie", cookie)
        .expect(200);
      expect(orderDetail.body.order.items[0].productName).toBe("Alpha Diamond Solitaire");

      // No hard-delete endpoint exists.
      await request(app)
        .delete(`/api/admin/products/${alpha.id}`)
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .expect(404);
      await expect(prisma.product.delete({ where: { id: alpha.id } })).rejects.toThrow();
      expect(await prisma.orderItem.count({ where: { productId: alpha.id } })).toBe(1);

      // Reactivating brings it back to the shop.
      await request(app)
        .patch(`/api/admin/products/${alpha.id}`)
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send({ isActive: true })
        .expect(200);
      await request(app).get("/api/products/alpha-diamond-solitaire").expect(200);
    });
  });

  describe("orders", () => {
    it("lists orders with status filter, search, and full details", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const first = await placeOrder("alpha-diamond-solitaire", "5", 1, "idem_admin_list_000001", {
        name: "Alice Buyer",
        email: "alice@example.com",
        phone: "+15551112222",
      });
      const second = await placeOrder("beta-emerald-halo", "5", 1, "idem_admin_list_000002", {
        name: "Bob Buyer",
        email: "bob@example.com",
        phone: "+15553334444",
      });

      const accepted = await transitionFulfillment(first.order.orderNumber, cookie, csrfToken, "ACCEPTED");
      expect(accepted.status).toBe(200);

      const confirmed = await request(app)
        .get("/api/admin/orders?status=CONFIRMED")
        .set("Cookie", cookie)
        .expect(200);
      expect(confirmed.body.total).toBe(1);
      expect(confirmed.body.items[0].orderNumber).toBe(first.order.orderNumber);
      expect(confirmed.body.items[0].customerName).toBe("Alice Buyer");
      expect(confirmed.body.items[0].itemCount).toBe(1);

      const pending = await request(app)
        .get("/api/admin/orders?status=PENDING")
        .set("Cookie", cookie)
        .expect(200);
      expect(pending.body.total).toBe(1);
      expect(pending.body.items[0].orderNumber).toBe(second.order.orderNumber);
      expect(pending.body.items[0].itemCount).toBe(1);

      const search = await request(app)
        .get("/api/admin/orders?search=bob@example.com")
        .set("Cookie", cookie)
        .expect(200);
      expect(search.body.total).toBe(1);
      expect(search.body.items[0].orderNumber).toBe(second.order.orderNumber);

      await request(app).get("/api/admin/orders?status=NOPE").set("Cookie", cookie).expect(400);

      const detail = await request(app)
        .get(`/api/admin/orders/${first.order.orderNumber}`)
        .set("Cookie", cookie)
        .expect(200);
      expect(detail.body.order).toMatchObject({
        orderNumber: first.order.orderNumber,
        status: "CONFIRMED",
        paymentStatus: "PAID",
        paymentMethod: "RAZORPAY",
        customerName: "Alice Buyer",
        email: "alice@example.com",
        phone: "+15551112222",
        addressLine1: "123 Main St",
        addressLine2: "Apt 4",
        city: "New York",
        state: "NY",
        postalCode: "10001",
        country: "United States",
        totalCents: 99500,
        importDutyCents: 0,
        allowedNextStatuses: ["SHIPPED", "CANCELLED"],
      });
      expect(detail.body.order.paidAt).toBeTruthy();
      expect(detail.body.order.razorpayOrderId).toBeTruthy();
      expect(detail.body.order.razorpayPaymentId).toBeTruthy();
      expect(confirmed.body.items[0].paymentStatus).toBe("PAID");
      expect(detail.body.order.items).toEqual([
        {
          id: expect.any(Number),
          productName: "Alpha Diamond Solitaire",
          hsCode: "7113",
          ringSize: "5",
          unitPriceCents: 99500,
          quantity: 1,
          lineTotalCents: 99500,
          selectedOptions: null,
          engravingText: null,
          engravingPriceCents: 0,
          sizeType: "RING",
          sizeLabel: "Ring size",
          sizeText: "Ring size 5",
          categorySlug: "rings",
          product: {
            shape: "ROUND",
            stone: "DIAMOND",
            metal: "YELLOW_GOLD",
            purity: "18K",
            category: { slug: "rings" },
            variants: expect.arrayContaining([
              { id: expect.any(Number), ringSize: "5", stock: expect.any(Number) },
            ]),
          },
        },
      ]);

      const missing = await request(app).get("/api/admin/orders/JER-AAAAAAAAAAAAAAAA").set("Cookie", cookie).expect(404);
      expect(missing.body.error).toBe("Order not found");
    });

    it("enforces only sensible status transitions", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const { order } = await placeOrder("alpha-diamond-solitaire", "5", 1, "idem_admin_status_00001");
      const num = order.orderNumber;

      const ship = { trackingNumber: "9400111899223344556677", carrier: "UPS" };
      const patch = async (status: string, extra: Record<string, unknown> = {}) => {
        const toStatus =
          status === "CONFIRMED" ? "ACCEPTED" :
          status === "SHIPPED" ? "SHIPPED" :
          status === "DELIVERED" ? "DELIVERED" :
          status === "CANCELLED" ? "CANCELLED" :
          status === "READY_TO_SHIP" ? "READY_TO_SHIP" :
          status === "PENDING" ? "PLACED" :
          status;
        const current = await prisma.order.findUniqueOrThrow({ where: { orderNumber: num } });
        return request(app)
          .post(`/api/admin/orders/${num}/fulfillment`)
          .set("Cookie", cookie)
          .set("X-CSRF-Token", csrfToken)
          .send({
            toStatus,
            version: current.version,
            ...(status === "SHIPPED" ? ship : {}),
            ...(status === "CANCELLED" ? { reason: "Customer requested cancellation", confirmOrderNumber: num } : {}),
            ...extra,
          });
      };

      await request(app).get(`/api/admin/orders/${num}`).set("Cookie", cookie).expect(200);
      expect(order.status).toBe("PENDING");

      // Invalid jumps from PENDING.
      expect((await patch("SHIPPED")).status).toBe(409);
      expect((await patch("DELIVERED")).status).toBe(409);
      expect((await patch("PENDING")).status).toBe(200);
      expect((await patch("BOGUS")).status).toBe(400);
      const unchanged = await prisma.order.findUniqueOrThrow({ where: { orderNumber: num } });
      expect(unchanged.status).toBe("PENDING");

      const confirmed = await patch("CONFIRMED");
      expect(confirmed.status).toBe(200);
      expect(confirmed.body.order.status).toBe("CONFIRMED");
      expect(confirmed.body.order.allowedFulfillmentTransitions).toContain("IN_PRODUCTION");

      expect((await patch("DELIVERED")).status).toBe(409);
      expect((await patch("PENDING")).status).toBe(409);
      expect((await patch("CONFIRMED")).status).toBe(200);

      // Shipping requires both tracking number and carrier, and tracking input
      // is rejected for any other transition.
      const currentBeforeShip = await prisma.order.findUniqueOrThrow({ where: { orderNumber: num } });
      const noTracking = await request(app)
        .post(`/api/admin/orders/${num}/fulfillment`)
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send({ toStatus: "SHIPPED", version: currentBeforeShip.version })
        .expect(400);
      expect(JSON.stringify(noTracking.body)).toMatch(/carrier|required/i);
      const currentBeforeTrackOnly = await prisma.order.findUniqueOrThrow({ where: { orderNumber: num } });
      await request(app)
        .post(`/api/admin/orders/${num}/fulfillment`)
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send({ toStatus: "SHIPPED", version: currentBeforeTrackOnly.version, trackingNumber: "TRACK-ONLY" })
        .expect(400);
      expect((await patch("CONFIRMED", { trackingNumber: "TRACK-ONLY" })).status).toBe(400);

      expect((await patch("READY_TO_SHIP")).status).toBe(200);
      const shipped = await patch("SHIPPED");
      expect(shipped.status).toBe(200);
      expect(shipped.body.order.status).toBe("SHIPPED");
      expect(shipped.body.order.trackingNumber).toBe(ship.trackingNumber);
      expect(shipped.body.order.carrier).toBe("UPS");
      expect(shipped.body.order.shippedAt).toBeTruthy();
      const shippedEmails = await prisma.orderEmail.findMany({
        where: { type: "ORDER_SHIPPED", order: { orderNumber: num } },
      });
      expect(shippedEmails).toHaveLength(1);
      expect(shippedEmails[0].status).toBe("FAILED"); // no SMTP configured in tests
      expect(shippedEmails[0].lastError).toBe("SMTP is not configured");

      // Shipped orders can only be delivered, never cancelled.
      expect((await patch("CANCELLED")).status).toBe(409);
      expect((await patch("CONFIRMED")).status).toBe(409);

      const delivered = await patch("DELIVERED");
      expect(delivered.status).toBe(200);
      expect(delivered.body.order.status).toBe("DELIVERED");
      expect(delivered.body.order.allowedNextStatuses).toEqual([]);

      // Terminal states reject everything.
      expect((await patch("CANCELLED")).status).toBe(409);
      expect((await patch("SHIPPED")).status).toBe(409);
      const stock = await prisma.productVariant.findUniqueOrThrow({ where: { id: (await getVariant("alpha-diamond-solitaire", "5")).variant.id } });
      expect(stock.stock).toBe(1); // 2 - 1, not restored by rejected cancel
    });

    it("requires a recorded refund decision to cancel a paid order, then restores stock exactly once", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const { order, variant } = await placeOrder("alpha-diamond-solitaire", "5", 2, "idem_admin_cancel_00001");

      const afterOrder = await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
      expect(afterOrder.stock).toBe(0);

      const cancel = () => transitionFulfillment(
        order.orderNumber,
        cookie,
        csrfToken,
        "CANCELLED",
        { reason: "Customer requested cancellation", confirmOrderNumber: order.orderNumber }
      );

      // A paid order cancellation requires confirmation and a reason.
      const missingDecision = await transitionFulfillment(
        order.orderNumber,
        cookie,
        csrfToken,
        "CANCELLED",
        {}
      );
      expect(missingDecision.status).toBe(400);
      expect(missingDecision.body.error).toBeTruthy();
      expect((await prisma.order.findUniqueOrThrow({ where: { orderNumber: order.orderNumber } })).status).toBe("PENDING");
      expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(0);

      const first = await cancel();
      expect(first.status).toBe(200);
      expect(first.body.order.status).toBe("CANCELLED");
      expect(first.body.order.paymentStatus).toBe("PAID");
      expect(first.body.order.allowedFulfillmentTransitions).toContain("REFUNDED");

      const second = await cancel();
      expect(second.status).toBe(200);

      const restored = await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
      expect(restored.stock).toBe(2); // restored exactly once, not 4
      expect(second.body.idempotent).toBe(true);

      // Cancelled cannot move directly to CONFIRMED.
      const wrongTransition = await transitionFulfillment(order.orderNumber, cookie, csrfToken, "ACCEPTED");
      expect(wrongTransition.status).toBe(409);
      expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(2);
    });

    it("cancels an unpaid online order without a refund decision and restores its reservation", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const { order, variant } = await placeUnpaidOrder(
        "alpha-diamond-solitaire",
        "5",
        1,
        "idem_admin_unpaid_cancel1"
      );
      expect(order.paymentStatus).toBe("AWAITING_PAYMENT");
      expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(1);

      // Unpaid orders cannot move into fulfilment.
      const confirm = await transitionFulfillment(order.orderNumber, cookie, csrfToken, "ACCEPTED");
      expect(confirm.status).toBe(409);
      expect(confirm.body.error).toMatch(/not in the fulfilment workflow/i);

      const detail = await request(app)
        .get(`/api/admin/orders/${order.orderNumber}`)
        .set("Cookie", cookie)
        .expect(200);
      expect(detail.body.order.paymentStatus).toBe("AWAITING_PAYMENT");
      expect(detail.body.order.fulfillmentStatus).toBeNull();

      const cancelledUnpaid = await transitionFulfillment(
        order.orderNumber,
        cookie,
        csrfToken,
        "CANCELLED",
        { reason: "Customer requested cancellation", confirmOrderNumber: order.orderNumber }
      );
      expect(cancelledUnpaid.status).toBe(409);
      expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(1);
    });

    it("auto-cancels an unpaid failed-payment order after its hold expires and blocks fulfilment", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const { order, variant } = await placeUnpaidOrder(
        "alpha-diamond-solitaire",
        "5",
        1,
        "idem_admin_expiry_000001"
      );
      expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(1);

      // Simulate a failed payment attempt during the hold: the order stays
      // pending with payment failed until the 30-minute hold expires.
      await prisma.order.update({
        where: { orderNumber: order.orderNumber },
        data: { paymentStatus: "PAYMENT_FAILED" },
      });
      const beforeExpiry = await request(app)
        .get(`/api/admin/orders/${order.orderNumber}`)
        .set("Cookie", cookie)
        .expect(200);
      expect(beforeExpiry.body.order).toMatchObject({
        status: "PENDING",
        paymentStatus: "PAYMENT_FAILED",
        allowedNextStatuses: ["CANCELLED"],
      });

      await prisma.order.update({
        where: { orderNumber: order.orderNumber },
        data: { stockReleaseAt: new Date(Date.now() - 1000) },
      });

      // Reading the order sweeps expired holds and cancels the order.
      const detail = await request(app)
        .get(`/api/admin/orders/${order.orderNumber}`)
        .set("Cookie", cookie)
        .expect(200);
      expect(detail.body.order).toMatchObject({
        status: "CANCELLED",
        paymentStatus: "PAYMENT_FAILED",
        allowedNextStatuses: [],
      });
      expect(detail.body.order.expiryCancelledAt).toBeTruthy();
      expect(detail.body.order.stockReleasedAt).toBeTruthy();
      expect(detail.body.order.refundDecision).toBeNull();

      // Expired orders cannot be confirmed or shipped, and cancellation is terminal.
      expect((await transitionFulfillment(order.orderNumber, cookie, csrfToken, "ACCEPTED")).status).toBe(409);
      expect((await transitionFulfillment(order.orderNumber, cookie, csrfToken, "CANCELLED", {
        reason: "Customer requested cancellation",
        confirmOrderNumber: order.orderNumber,
      })).status).toBe(409);

      // Stock is restored exactly once and the expiry timestamp never moves.
      expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(2);
      const expiryAt = detail.body.order.expiryCancelledAt as string;
      await request(app).get("/api/admin/orders").set("Cookie", cookie).expect(200);
      const after = await prisma.order.findUniqueOrThrow({ where: { orderNumber: order.orderNumber } });
      expect(after.expiryCancelledAt!.toISOString()).toBe(expiryAt);
      expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(2);
    });

    it("restores stock exactly once when two cancellations race", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const { order, variant } = await placeOrder("beta-emerald-halo", "5", 1, "idem_admin_race_000001");
      expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(0);

      const cancel = () => transitionFulfillment(order.orderNumber, cookie, csrfToken, "CANCELLED", {
        reason: "Customer requested cancellation",
        confirmOrderNumber: order.orderNumber,
      });

      const [a, b] = await Promise.all([cancel(), cancel()]);
      expect([a.status, b.status].sort()).toEqual([200, 409]);

      const restored = await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
      expect(restored.stock).toBe(1);
      const stored = await prisma.order.findUniqueOrThrow({ where: { orderNumber: order.orderNumber } });
      expect(stored.status).toBe("CANCELLED");
      expect(stored.cancellationReason).toBe("Customer requested cancellation");
    });

    it("offline products can still have their existing orders managed", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const { order } = await placeOrder("gamma-ruby-band", "5", 1, "idem_admin_inactive_0001");
      const gamma = await prisma.product.findUniqueOrThrow({ where: { slug: "gamma-ruby-band" } });
      await request(app)
        .post(`/api/admin/products/${gamma.id}/deactivate`)
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .expect(200);

      expect((await transitionFulfillment(order.orderNumber, cookie, csrfToken, "ACCEPTED")).status).toBe(200);
    });

    it("does not log customer details while creating or managing orders", async () => {
      const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      try {
        const { order } = await placeOrder("alpha-diamond-solitaire", "5", 1, "idem_admin_logs_000001", {
          name: "Secret Customer Name",
          email: "secret-customer@example.com",
          phone: "+15559998888",
        });
        const { cookie, csrfToken } = await loginAsAdmin();
        await request(app).get("/api/admin/orders").set("Cookie", cookie).expect(200);
        await request(app).get(`/api/admin/orders/${order.orderNumber}`).set("Cookie", cookie).expect(200);
        const cancelled = await transitionFulfillment(order.orderNumber, cookie, csrfToken, "CANCELLED", {
          reason: "Customer requested cancellation",
          confirmOrderNumber: order.orderNumber,
        });
        expect(cancelled.status).toBe(200);

        const logged = [...logSpy.mock.calls, ...errorSpy.mock.calls].flat().map(String).join("\n");
        expect(logged).not.toContain("Secret Customer Name");
        expect(logged).not.toContain("secret-customer@example.com");
        expect(logged).not.toContain("+15559998888");
      } finally {
        logSpy.mockRestore();
        errorSpy.mockRestore();
      }
    });

    it("keeps legacy Cash on Delivery orders readable and manageable in the admin panel", async () => {
      const { cookie } = await loginAsAdmin();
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
          idempotencyKey: "legacy_cod_admin_000001",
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

      const list = await request(app)
        .get("/api/admin/orders?search=legacy@example.com")
        .set("Cookie", cookie)
        .expect(200);
      expect(list.body.total).toBe(1);
      expect(list.body.items[0]).toMatchObject({
        orderNumber: legacy.orderNumber,
        paymentMethod: "CASH_ON_DELIVERY",
        paymentStatus: null,
        totalCents: 99500,
      });

      const detail = await request(app)
        .get(`/api/admin/orders/${legacy.orderNumber}`)
        .set("Cookie", cookie)
        .expect(200);
      expect(detail.body.order).toMatchObject({
        orderNumber: legacy.orderNumber,
        status: "PENDING",
        paymentMethod: "CASH_ON_DELIVERY",
        paymentStatus: null,
        shippingCents: null,
        taxCents: null,
        totalCents: 99500,
        allowedNextStatuses: ["CONFIRMED", "CANCELLED"],
      });

      // Legacy COD orders remain readable and are not entered into the new unpaid workflow.
      expect((await prisma.order.findUniqueOrThrow({ where: { orderNumber: legacy.orderNumber } })).fulfillmentStatus).toBeNull();

      // Invoices are only for paid online orders.
      const invoice = await request(app)
        .get(`/api/admin/orders/${legacy.orderNumber}/invoice`)
        .set("Cookie", cookie)
        .expect(409);
      expect(invoice.body.error).toMatch(/only for paid orders/i);

      // Public order lookup remains readable too.
      const publicOrder = await request(app).get(`/api/orders/${legacy.orderNumber}`).expect(200);
      expect(publicOrder.body.order.paymentMethod).toBe("CASH_ON_DELIVERY");
    });

    it("blocks invoice downloads until seller details are complete, then exports a numbered Indian export invoice with escaped customer details", async () => {
      const { cookie } = await loginAsAdmin();
      await prisma.storeSettings.update({
        where: { id: 1 },
        data: {
          configured: true,
          shippingFeeCents: 1500,
          importDutyRateBps: 500,
          sellerLegalName: null,
          sellerAddress: null,
          sellerGstin: null,
          sellerIec: null,
          sellerLutReference: null,
        },
      });
      const { order } = await placeOrder("alpha-diamond-solitaire", "5", 1, "idem_admin_invoice_0001", {
        name: "Alice <script>alert(1)</script>",
        email: "alice@example.com",
      });

      const stored = await prisma.order.findUniqueOrThrow({
        where: { orderNumber: order.orderNumber },
        select: { invoiceNumber: true, invoiceFinancialYear: true, razorpayPaymentId: true },
      });
      expect(stored.invoiceNumber).toBe(`JER/${financialYearLabel(new Date())}/0001`);
      expect(stored.invoiceNumber).toBe(`JER/${stored.invoiceFinancialYear}/0001`);
      const invoiceNumber = stored.invoiceNumber!;

      // Download is blocked while seller/export details are incomplete.
      const blocked = await request(app)
        .get(`/api/admin/orders/${order.orderNumber}/invoice`)
        .set("Cookie", cookie)
        .expect(409);
      expect(blocked.body.error).toMatch(/seller details are complete/i);
      expect(blocked.body.error).toMatch(/legal name/i);
      expect(blocked.body.error).toMatch(/GSTIN/i);
      expect(blocked.headers["content-disposition"]).toBeUndefined();

      await prisma.storeSettings.update({
        where: { id: 1 },
        data: {
          sellerLegalName: "Jerlia Exports Private Limited",
          sellerAddress: "12 Marine Drive\nMumbai 400020\nIndia",
          sellerGstin: "27ABCDE1234F1Z5",
          sellerIec: "ABCDE1234F",
          sellerLutReference: "LUT/2026-27/001",
          sellerCountryOfOrigin: "India",
        },
      });

      const res = await request(app)
        .get(`/api/admin/orders/${order.orderNumber}/invoice`)
        .set("Cookie", cookie)
        .expect(200);

      const safeFilename = `invoice-${invoiceNumber.replace(/[^A-Za-z0-9-]+/g, "-")}.html`;
      expect(res.headers["content-type"]).toMatch(/^text\/html;\s*charset=utf-8/i);
      expect(res.headers["content-disposition"]).toBe(`attachment; filename="${safeFilename}"`);
      expect(res.headers["cache-control"]).toBe("no-store");
      expect(res.headers["content-security-policy"]).toContain("default-src 'none'");

      const html = res.text;
      expect(html).toContain(`<strong>Invoice number:</strong> ${invoiceNumber}`);
      expect(html).toContain("<strong>Invoice date:</strong>");
      expect(html).toContain("Jerlia Exports Private Limited");
      expect(html).toContain("12 Marine Drive<br />Mumbai 400020<br />India");
      expect(html).toContain("GSTIN: 27ABCDE1234F1Z5");
      expect(html).toContain("IEC: ABCDE1234F");
      expect(html).toContain("LUT reference: LUT/2026-27/001");
      expect(html).toContain("Country of origin: India");
      expect(html).toContain("Exporter (Seller)");
      expect(html).toContain("Buyer / Consignee");
      expect(html).toContain("alice@example.com");
      expect(html).toContain("<th>HS code</th>");
      expect(html).toContain("<td>7113</td>");
      expect(html).toContain("Unit price (USD)");
      expect(html).toContain("Line total (USD)");
      expect(html).toContain("Alpha Diamond Solitaire");
      expect(html).toContain("$995.00");
      expect(html).toContain("US import duties included");
      expect(html).toContain("$15.00");
      expect(html).toContain("$49.75");
      expect(html).toContain("$1,059.75");
      expect(html).toContain("Supply meant for export under LUT without payment of IGST");
      expect(html).toContain(`Payment reference: ${stored.razorpayPaymentId}`);
      expect(html).toContain("PAID");
      expect(html).toContain(order.orderNumber);
      // Customer-supplied text is HTML-escaped.
      expect(html).toContain("Alice &lt;script&gt;alert(1)&lt;/script&gt;");
      expect(html).not.toContain("<script>alert(1)</script>");

      // Unpaid orders do not get an invoice.
      const unpaid = await placeUnpaidOrder("beta-emerald-halo", "5", 1, "idem_admin_invoice_0002");
      const unpaidInvoice = await request(app)
        .get(`/api/admin/orders/${unpaid.order.orderNumber}/invoice`)
        .set("Cookie", cookie)
        .expect(409);
      expect(unpaidInvoice.body.error).toMatch(/only for paid orders/i);

      // Unknown orders return 404.
      await request(app)
        .get("/api/admin/orders/JER-AAAAAAAAAAAAAAAA/invoice")
        .set("Cookie", cookie)
        .expect(404);
    });
  });

  describe("store settings", () => {
    it("starts unconfigured at zero rates, validates input, requires CSRF, and applies saved rates to checkout", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      await prisma.storeSettings.update({
        where: { id: 1 },
        data: { configured: false, shippingFeeCents: 0, importDutyRateBps: 0 },
      });

      const initial = await request(app).get("/api/admin/settings").set("Cookie", cookie).expect(200);
      expect(initial.body.settings).toMatchObject({
        configured: false,
        shippingFeeCents: 0,
        importDutyRateBps: 0,
        shippingFeeDollars: "0.00",
        importDutyPercent: "0.00",
        sellerLegalName: null,
        sellerAddress: null,
        sellerGstin: null,
        sellerIec: null,
        sellerLutReference: null,
        sellerCountryOfOrigin: "India",
        sellerDetailsComplete: false,
      });

      const publicInitial = await request(app).get("/api/settings").expect(200);
      expect(publicInitial.body.settings.configured).toBe(false);
      expect(publicInitial.body.settings.shippingFeeCents).toBe(0);
      expect(publicInitial.body.settings.importDutyRateBps).toBe(0);
      expect(publicInitial.body.settings).not.toHaveProperty("sellerGstin");
      expect(publicInitial.body.settings).not.toHaveProperty("sellerIec");
      expect(publicInitial.body.settings).not.toHaveProperty("sellerLutReference");
      expect(publicInitial.body.settings).not.toHaveProperty("sellerLegalName");
      expect(publicInitial.body.settings).not.toHaveProperty("sellerAddress");
      expect(publicInitial.body.settings).not.toHaveProperty("sellerDetailsComplete");

      const patch = (body: unknown, withCsrf = true) => {
        let req = request(app).patch("/api/admin/settings").set("Cookie", cookie);
        if (withCsrf) req = req.set("X-CSRF-Token", csrfToken);
        return req.send(body as object);
      };

      // CSRF is required for settings changes.
      await patch({ shippingFeeDollars: "25.50", importDutyPercent: "7.25" }, false).expect(403);

      // Invalid values are rejected and settings stay unconfigured.
      await patch({ shippingFeeDollars: "-1.00", importDutyPercent: "5" }).expect(400);
      await patch({ shippingFeeDollars: "10.001", importDutyPercent: "5" }).expect(400);
      await patch({ shippingFeeDollars: "10.00", importDutyPercent: "100.01" }).expect(400);
      await patch({ shippingFeeDollars: "10.00", importDutyPercent: "5.555" }).expect(400);
      await patch({ shippingFeeDollars: "10.00", importDutyPercent: "-2" }).expect(400);
      await patch({
        shippingFeeDollars: "10.00",
        importDutyPercent: "5",
        sellerLegalName: "x".repeat(201),
      }).expect(400);
      await patch({
        shippingFeeDollars: "10.00",
        importDutyPercent: "5",
        sellerCountryOfOrigin: "   ",
      }).expect(400);
      await patch({}).expect(400);
      const stillUnconfigured = await prisma.storeSettings.findUniqueOrThrow({ where: { id: 1 } });
      expect(stillUnconfigured.configured).toBe(false);
      expect(stillUnconfigured.shippingFeeCents).toBe(0);
      expect(stillUnconfigured.importDutyRateBps).toBe(0);

      // Valid save marks settings configured and persists integer cents/bps
      // plus the seller details printed on Indian export invoices.
      const sellerFields = {
        sellerLegalName: "Jerlia Exports Private Limited",
        sellerAddress: "12 Marine Drive\nMumbai 400020\nIndia",
        sellerGstin: "27ABCDE1234F1Z5",
        sellerIec: "ABCDE1234F",
        sellerLutReference: "LUT/2026-27/001",
        sellerCountryOfOrigin: "India",
      };
      const saved = await patch({
        shippingFeeDollars: "25.50",
        importDutyPercent: "7.25",
        ...sellerFields,
      }).expect(200);
      expect(saved.body.settings).toMatchObject({
        configured: true,
        shippingFeeCents: 2550,
        shippingFeeDollars: "25.50",
        importDutyRateBps: 725,
        importDutyPercent: "7.25",
        ...sellerFields,
        sellerDetailsComplete: true,
      });
      const stored = await prisma.storeSettings.findUniqueOrThrow({ where: { id: 1 } });
      expect(stored).toMatchObject({
        configured: true,
        shippingFeeCents: 2550,
        importDutyRateBps: 725,
        ...sellerFields,
      });

      const publicSaved = await request(app).get("/api/settings").expect(200);
      expect(publicSaved.body.settings).toMatchObject({
        configured: true,
        shippingFeeCents: 2550,
        importDutyRateBps: 725,
      });
      const publicJson = JSON.stringify(publicSaved.body);
      expect(publicJson).not.toContain("Jerlia Exports Private Limited");
      expect(publicJson).not.toContain("27ABCDE1234F1Z5");
      expect(publicJson).not.toContain("ABCDE1234F");
      expect(publicJson).not.toContain("LUT/2026-27/001");
      expect(publicSaved.body.settings).not.toHaveProperty("sellerGstin");

      // Checkout now uses the saved rates: 99500 + 2550 + round(99500 * 7.25%) = 109264.
      const placed = await placeUnpaidOrder("alpha-diamond-solitaire", "5", 1, "idem_admin_settings_001");
      expect(placed.order.subtotalCents).toBe(99500);
      expect(placed.order.shippingCents).toBe(2550);
      expect(placed.order.importDutyCents).toBe(7214);
      expect(placed.order.importDutyRateBps).toBe(725);
      expect(placed.order.totalCents).toBe(109264);
      expect(razorpay.calls[razorpay.calls.length - 1].body.amount).toBe(109264);

      // Zero is a real value once explicitly saved by an admin.
      await prisma.storeSettings.update({
        where: { id: 1 },
        data: { configured: false, shippingFeeCents: 0, importDutyRateBps: 0 },
      });
      const savedZero = await patch({ shippingFeeDollars: "0", importDutyPercent: "0" }).expect(200);
      expect(savedZero.body.settings).toMatchObject({
        configured: true,
        shippingFeeCents: 0,
        importDutyRateBps: 0,
        ...sellerFields,
        sellerDetailsComplete: true,
      });
    });
  });

  describe("uploads", () => {
    it("accepts real JPG, PNG, and WebP images with generated filenames", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const cases = [
        { buf: TEST_PNG, name: "../../evil.png", type: "image/png", ext: "png" },
        { buf: TEST_JPG, name: "photo.jpg", type: "image/jpeg", ext: "jpg" },
        { buf: TEST_WEBP, name: "photo.webp", type: "image/webp", ext: "webp" },
      ];

      for (const c of cases) {
        const res = await request(app)
          .post("/api/admin/uploads")
          .set("Cookie", cookie)
          .set("X-CSRF-Token", csrfToken)
          .attach("image", c.buf, { filename: c.name, contentType: c.type })
          .expect(201);

        expect(res.body.filename).toMatch(new RegExp(`^[a-z0-9]+-[a-f0-9]{32}\\.${c.ext}$`));
        expect(res.body.url).toBe(`/uploads/${res.body.filename}`);
        expect(res.body.url).not.toContain("evil");
        expect(res.body.url).not.toContain("..");

        const stored = await fs.readFile(path.join(uploadDir, res.body.filename));
        expect(stored.equals(c.buf)).toBe(true);

        // Uploaded files are served back through /uploads.
        const served = await request(app).get(res.body.url).expect(200);
        expect(served.headers["content-type"]).toContain(`image/${c.ext === "jpg" ? "jpeg" : c.ext}`);
      }
    });

    it("generates WebP and JPEG variants at every width for uploads", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const large = await sharp({
        create: { width: 2000, height: 1600, channels: 3, background: { r: 10, g: 40, b: 80 } },
      })
        .jpeg()
        .toBuffer();

      const res = await request(app)
        .post("/api/admin/uploads")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .attach("image", large, { filename: "large.jpg", contentType: "image/jpeg" })
        .expect(201);

      const base = res.body.filename.replace(/\.[^.]+$/, "");
      for (const width of [400, 800, 1200, 1600]) {
        for (const format of ["webp", "jpg"]) {
          const meta = await sharp(path.join(uploadDir, `${base}-${width}w.${format}`)).metadata();
          expect(meta.width).toBe(width);
          expect(meta.format).toBe(format === "webp" ? "webp" : "jpeg");
        }
      }

      // The original upload is kept unchanged.
      const stored = await fs.readFile(path.join(uploadDir, res.body.filename));
      expect(stored.equals(large)).toBe(true);
    });

    it("can attach an uploaded image to a product", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const upload = await request(app)
        .post("/api/admin/uploads")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .attach("image", TEST_PNG, { filename: "ring.png", contentType: "image/png" })
        .expect(201);

      const created = await request(app)
        .post("/api/admin/products")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send(
          productPayload({
            slug: "upload-test-ring",
            images: [{ url: upload.body.url, altText: "Uploaded ring" }],
            variants: [{ ringSize: "5", stock: 1, sku: "UPLOAD-TEST-5", priceAdjustmentDollars: "0" }],
          })
        )
        .expect(201);
      expect(created.body.product.images[0].url).toBe(upload.body.url);

      const pub = await request(app).get("/api/products/upload-test-ring").expect(200);
      expect(pub.body.product.images[0].url).toBe(upload.body.url);
    });

    it("rejects fake images, SVG, and content that does not match the filename", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const before = (await fs.readdir(uploadDir)).length;
      const upload = (buf: Buffer, filename: string, contentType: string) =>
        request(app)
          .post("/api/admin/uploads")
          .set("Cookie", cookie)
          .set("X-CSRF-Token", csrfToken)
          .attach("image", buf, { filename, contentType });

      const fakeJpg = await upload(Buffer.from("this is definitely not an image"), "fake.jpg", "image/jpeg").expect(400);
      expect(fakeJpg.body.error).toMatch(/Only JPG, PNG and WebP/i);

      await upload(Buffer.from("<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>"), "ring.svg", "image/svg+xml").expect(400);
      await upload(Buffer.from("<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>"), "ring.png", "image/png").expect(400);
      await upload(Buffer.from("GIF89a fake gif bytes"), "fake.jpg", "image/jpeg").expect(400);

      // Missing file is rejected too.
      await request(app)
        .post("/api/admin/uploads")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .expect(400);

      // CSRF is still required for uploads.
      await request(app)
        .post("/api/admin/uploads")
        .set("Cookie", cookie)
        .attach("image", TEST_PNG, { filename: "ring.png", contentType: "image/png" })
        .expect(403);

      expect((await fs.readdir(uploadDir)).length).toBe(before);
    });

    it("rejects files larger than 5 MB", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const before = (await fs.readdir(uploadDir)).length;
      const tooBig = Buffer.alloc(5 * 1024 * 1024 + 1);
      TEST_PNG.copy(tooBig);

      const res = await request(app)
        .post("/api/admin/uploads")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .attach("image", tooBig, { filename: "huge.png", contentType: "image/png" })
        .expect(413);
      expect(res.body.error).toMatch(/5 MB/i);
      expect((await fs.readdir(uploadDir)).length).toBe(before);
    });
  });
});
