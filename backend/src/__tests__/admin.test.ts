import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { spawnSync } from "child_process";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { resetAndSeedTestDb, disconnectTestDb, prisma } from "./helpers";
import { resetLoginRateLimit } from "../lib/loginRateLimit";
import { resetOrderRateLimit } from "../lib/orderRateLimit";

let app: import("express").Express;
let uploadDir: string;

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
  const variant = product.variants.find((v) => v.ringSize === ringSize);
  if (!variant) throw new Error(`missing variant ${slug} ${ringSize}`);
  return { product, variant };
}

async function placeOrder(
  slug: string,
  ringSize: string,
  quantity: number,
  idempotencyKey: string,
  customerOverrides: Record<string, string> = {}
) {
  const { variant } = await getVariant(slug, ringSize);
  const res = await request(app)
    .post("/api/orders")
    .send({
      idempotencyKey,
      paymentMethod: "CASH_ON_DELIVERY",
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
      items: [{ variantId: variant.id, quantity }],
    })
    .expect(201);
  return { order: res.body.order, variant };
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
    await resetAndSeedTestDb();
    const mod = await import("../app");
    app = mod.createApp();
  });

  beforeEach(async () => {
    resetLoginRateLimit();
    resetOrderRateLimit();
    await resetAndSeedTestDb();
    await prisma.adminUser.create({
      data: { email: ADMIN_EMAIL, passwordHash: ADMIN_PASSWORD_HASH },
    });
  });

  afterAll(async () => {
    delete process.env.UPLOAD_DIR;
    await fs.rm(uploadDir, { recursive: true, force: true });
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
        request(app).patch(`/api/admin/orders/${orderNumber}/status`).send({ status: "CONFIRMED" }),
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
      expect(Number(product.weightGrams)).toBe(3.25);
      expect(product.variants).toHaveLength(2);
      const size5 = product.variants.find((v: any) => v.ringSize === "5");
      const size6 = product.variants.find((v: any) => v.ringSize === "6");
      expect(size5).toMatchObject({ stock: 4, sku: "ADMIN-TEST-5", priceAdjustment: -5025 });
      expect(size6).toMatchObject({ stock: 0, sku: "ADMIN-TEST-6", priceAdjustment: null });

      // Stored as integer cents in the database.
      const stored = await prisma.product.findUnique({ where: { slug: "admin-test-ring" }, include: { variants: true } });
      expect(stored?.basePrice).toBe(125050);
      expect(stored?.variants.find((v) => v.ringSize === "5")?.priceAdjustment).toBe(-5025);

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
      const v5 = product.variants.find((v: any) => v.ringSize === "5");
      const v6 = product.variants.find((v: any) => v.ringSize === "6");

      const res = await request(app)
        .patch(`/api/admin/products/${product.id}`)
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send({
          name: "Admin Test Ring Updated",
          basePriceDollars: "1300.00",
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
      expect(updated.variants).toHaveLength(3);
      const updated5 = updated.variants.find((v: any) => v.ringSize === "5");
      const updated6 = updated.variants.find((v: any) => v.ringSize === "6");
      const updated7 = updated.variants.find((v: any) => v.ringSize === "7");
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

      await request(app)
        .patch(`/api/admin/orders/${first.order.orderNumber}/status`)
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send({ status: "CONFIRMED" })
        .expect(200);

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
        customerName: "Alice Buyer",
        email: "alice@example.com",
        phone: "+15551112222",
        addressLine1: "123 Main St",
        addressLine2: "Apt 4",
        city: "New York",
        state: "NY",
        postalCode: "10001",
        country: "United States",
        paymentMethod: "CASH_ON_DELIVERY",
        totalCents: 99500,
        allowedNextStatuses: ["SHIPPED", "CANCELLED"],
      });
      expect(detail.body.order.items).toEqual([
        {
          productName: "Alpha Diamond Solitaire",
          ringSize: "5",
          unitPriceCents: 99500,
          quantity: 1,
          lineTotalCents: 99500,
        },
      ]);

      const missing = await request(app).get("/api/admin/orders/JER-AAAAAAAAAAAAAAAA").set("Cookie", cookie).expect(404);
      expect(missing.body.error).toBe("Order not found");
    });

    it("enforces only sensible status transitions", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const { order } = await placeOrder("alpha-diamond-solitaire", "5", 1, "idem_admin_status_00001");
      const num = order.orderNumber;

      const patch = (status: string) =>
        request(app)
          .patch(`/api/admin/orders/${num}/status`)
          .set("Cookie", cookie)
          .set("X-CSRF-Token", csrfToken)
          .send({ status });

      await request(app).get(`/api/admin/orders/${num}`).set("Cookie", cookie).expect(200);
      expect(order.status).toBe("PENDING");

      // Invalid jumps from PENDING.
      await patch("SHIPPED").expect(409);
      await patch("DELIVERED").expect(409);
      await patch("PENDING").expect(409);
      await patch("BOGUS").expect(400);
      const unchanged = await prisma.order.findUniqueOrThrow({ where: { orderNumber: num } });
      expect(unchanged.status).toBe("PENDING");

      const confirmed = await patch("CONFIRMED").expect(200);
      expect(confirmed.body.order.status).toBe("CONFIRMED");
      expect(confirmed.body.order.allowedNextStatuses).toEqual(["SHIPPED", "CANCELLED"]);

      await patch("DELIVERED").expect(409);
      await patch("PENDING").expect(409);
      await patch("CONFIRMED").expect(409);

      await patch("SHIPPED").expect(200);
      // Shipped orders can only be delivered, never cancelled.
      await patch("CANCELLED").expect(409);
      await patch("CONFIRMED").expect(409);

      const delivered = await patch("DELIVERED").expect(200);
      expect(delivered.body.order.status).toBe("DELIVERED");
      expect(delivered.body.order.allowedNextStatuses).toEqual([]);

      // Terminal states reject everything.
      await patch("CANCELLED").expect(409);
      await patch("SHIPPED").expect(409);
      const stock = await prisma.productVariant.findUniqueOrThrow({ where: { id: (await getVariant("alpha-diamond-solitaire", "5")).variant.id } });
      expect(stock.stock).toBe(1); // 2 - 1, not restored by rejected cancel
    });

    it("cancels an order and restores stock, including a second cancel attempt being rejected", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const { order, variant } = await placeOrder("alpha-diamond-solitaire", "5", 2, "idem_admin_cancel_00001");

      const afterOrder = await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
      expect(afterOrder.stock).toBe(0);

      const cancel = () =>
        request(app)
          .patch(`/api/admin/orders/${order.orderNumber}/status`)
          .set("Cookie", cookie)
          .set("X-CSRF-Token", csrfToken)
          .send({ status: "CANCELLED" });

      const first = await cancel().expect(200);
      expect(first.body.order.status).toBe("CANCELLED");
      expect(first.body.order.allowedNextStatuses).toEqual([]);

      const second = await cancel().expect(409);

      const restored = await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
      expect(restored.stock).toBe(2); // restored exactly once, not 4
      expect(second.body.error).toMatch(/Cannot change order status/i);

      // Cancelled is terminal.
      await request(app)
        .patch(`/api/admin/orders/${order.orderNumber}/status`)
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send({ status: "CONFIRMED" })
        .expect(409);
      expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(2);
    });

    it("restores stock exactly once when two cancellations race", async () => {
      const { cookie, csrfToken } = await loginAsAdmin();
      const { order, variant } = await placeOrder("beta-emerald-halo", "5", 1, "idem_admin_race_000001");
      expect((await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock).toBe(0);

      const cancel = () =>
        request(app)
          .patch(`/api/admin/orders/${order.orderNumber}/status`)
          .set("Cookie", cookie)
          .set("X-CSRF-Token", csrfToken)
          .send({ status: "CANCELLED" });

      const [a, b] = await Promise.all([cancel(), cancel()]);
      expect([a.status, b.status].sort()).toEqual([200, 409]);

      const restored = await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
      expect(restored.stock).toBe(1);
      const stored = await prisma.order.findUniqueOrThrow({ where: { orderNumber: order.orderNumber } });
      expect(stored.status).toBe("CANCELLED");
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

      await request(app)
        .patch(`/api/admin/orders/${order.orderNumber}/status`)
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send({ status: "CONFIRMED" })
        .expect(200);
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
        await request(app)
          .patch(`/api/admin/orders/${order.orderNumber}/status`)
          .set("Cookie", cookie)
          .set("X-CSRF-Token", csrfToken)
          .send({ status: "CANCELLED" })
          .expect(200);

        const logged = [...logSpy.mock.calls, ...errorSpy.mock.calls].flat().map(String).join("\n");
        expect(logged).not.toContain("Secret Customer Name");
        expect(logged).not.toContain("secret-customer@example.com");
        expect(logged).not.toContain("+15559998888");
      } finally {
        logSpy.mockRestore();
        errorSpy.mockRestore();
      }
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
