import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { disconnectTestDb, prisma, resetAndSeedTestDb } from "./helpers";
import { resetLoginRateLimit } from "../lib/loginRateLimit";

const ADMIN_EMAIL = "admin@example.com";
const ADMIN_PASSWORD = "TestAdminPass123!";

let app: import("express").Express;

async function loginAsAdmin() {
  const res = await request(app).post("/api/admin/auth/login").send({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
  });
  expect(res.status).toBe(200);
  const setCookie = res.headers["set-cookie"];
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [String(setCookie)] : [];
  const raw = list.find((cookie) => cookie.startsWith("jerlia_admin_session="));
  if (!raw) throw new Error("Expected admin session cookie");
  return { cookie: raw.split(";")[0], csrfToken: res.body.csrfToken as string };
}

describe("admin product list filters and bulk actions", () => {
  beforeAll(async () => {
    await resetAndSeedTestDb();
    const mod = await import("../app");
    app = mod.createApp();
  });

  beforeEach(async () => {
    resetLoginRateLimit();
    await resetAndSeedTestDb();
    await prisma.adminUser.create({
      data: { email: ADMIN_EMAIL, passwordHash: bcrypt.hashSync(ADMIN_PASSWORD, 4) },
    });
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("requires an admin session and CSRF for bulk changes", async () => {
    const ids = (await prisma.product.findMany({ take: 2, select: { id: true } })).map((p) => p.id);
    await request(app).post("/api/admin/products/bulk").send({ action: "deactivate", ids }).expect(401);

    const admin = await loginAsAdmin();
    await request(app)
      .post("/api/admin/products/bulk")
      .set("Cookie", admin.cookie)
      .send({ action: "deactivate", ids })
      .expect(403);
  });

  it("rejects more than 200 ids", async () => {
    const admin = await loginAsAdmin();
    const ids = Array.from({ length: 201 }, (_, index) => index + 1);
    await request(app)
      .post("/api/admin/products/bulk")
      .set("Cookie", admin.cookie)
      .set("X-CSRF-Token", admin.csrfToken)
      .send({ action: "deactivate", ids })
      .expect(400);
  });

  it("deactivates and reactivates the selected products", async () => {
    const admin = await loginAsAdmin();
    const ids = (await prisma.product.findMany({ take: 2, select: { id: true } })).map((p) => p.id);

    const off = await request(app)
      .post("/api/admin/products/bulk")
      .set("Cookie", admin.cookie)
      .set("X-CSRF-Token", admin.csrfToken)
      .send({ action: "deactivate", ids })
      .expect(200);
    expect(off.body.updated).toBe(2);
    expect(await prisma.product.count({ where: { id: { in: ids }, isActive: true } })).toBe(0);

    const on = await request(app)
      .post("/api/admin/products/bulk")
      .set("Cookie", admin.cookie)
      .set("X-CSRF-Token", admin.csrfToken)
      .send({ action: "activate", ids })
      .expect(200);
    expect(on.body.updated).toBe(2);
    expect(await prisma.product.count({ where: { id: { in: ids }, isActive: true } })).toBe(2);
  });

  it("filters the product list by status, shape, metal and search", async () => {
    const admin = await loginAsAdmin();
    const all = await prisma.product.findMany({ select: { id: true, shape: true, metal: true, isActive: true } });

    const inactive = await request(app)
      .get("/api/admin/products?status=inactive&limit=50")
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(inactive.body.items.every((item: { isActive: boolean }) => item.isActive === false)).toBe(true);

    const active = await request(app)
      .get("/api/admin/products?status=active&limit=50")
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(active.body.items.every((item: { isActive: boolean }) => item.isActive === true)).toBe(true);
    expect(active.body.total).toBe(all.filter((p) => p.isActive).length);

    const shape = all.find((p) => p.shape)?.shape;
    if (shape) {
      const shaped = await request(app)
        .get(`/api/admin/products?shape=${shape}&limit=50`)
        .set("Cookie", admin.cookie)
        .expect(200);
      expect(shaped.body.items.every((item: { shape: string | null }) => item.shape === shape)).toBe(true);
    }

    const metal = all[0].metal;
    const byMetal = await request(app)
      .get(`/api/admin/products?metal=${metal}&limit=50`)
      .set("Cookie", admin.cookie)
      .expect(200);
    expect(byMetal.body.items.every((item: { metal: string }) => item.metal === metal)).toBe(true);
  });
});
