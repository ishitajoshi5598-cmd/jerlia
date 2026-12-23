import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { disconnectTestDb, prisma, resetAndSeedTestDb } from "./helpers";
import { resetAdminSearchRateLimit, ADMIN_SEARCH_RATE_LIMIT_MAX } from "../lib/adminSearchRateLimit";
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
  return raw.split(";")[0];
}

describe("admin command palette search", () => {
  beforeAll(async () => {
    await resetAndSeedTestDb();
    const mod = await import("../app");
    app = mod.createApp();
  });

  beforeEach(async () => {
    resetAdminSearchRateLimit();
    resetLoginRateLimit();
    await prisma.adminUser.deleteMany();
    await prisma.adminUser.create({
      data: { email: ADMIN_EMAIL, passwordHash: bcrypt.hashSync(ADMIN_PASSWORD, 4) },
    });
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("requires an admin session", async () => {
    await request(app).get("/api/admin/search?q=ring").expect(401);
  });

  it("needs at least two characters", async () => {
    const cookie = await loginAsAdmin();
    const res = await request(app).get("/api/admin/search?q=a").set("Cookie", cookie).expect(200);
    expect(res.body).toEqual({ orders: [], products: [], customers: [] });
  });

  it("caps each group at 8 and returns no emails, phones or addresses", async () => {
    const categoryId = (await prisma.category.findFirstOrThrow()).id;
    await prisma.product.createMany({
      data: Array.from({ length: 10 }, (_, index) => ({
        name: `Palette Ring ${index}`,
        slug: `palette-ring-${index}`,
        description: "x",
        basePrice: 1000,
        metal: "YELLOW_GOLD" as const,
        purity: "18K",
        stone: "DIAMOND" as const,
        style: "SOLITAIRE" as const,
        weightGrams: 1,
        categoryId,
      })),
    });
    const cookie = await loginAsAdmin();
    const res = await request(app).get("/api/admin/search?q=Palette").set("Cookie", cookie).expect(200);
    expect(res.body.products.length).toBe(8);
    const serialized = JSON.stringify(res.body).toLowerCase();
    for (const forbidden of ["@", "phone", "address", "email", "shipping"]) {
      expect(serialized).not.toContain(forbidden);
    }
    expect(res.body.orders).toEqual([]);
    expect(res.body.customers).toEqual([]);
  });

  it("rate limits to 30 requests per minute", async () => {
    const cookie = await loginAsAdmin();
    for (let i = 0; i < ADMIN_SEARCH_RATE_LIMIT_MAX; i++) {
      await request(app).get("/api/admin/search?q=ring").set("Cookie", cookie).expect(200);
    }
    await request(app).get("/api/admin/search?q=ring").set("Cookie", cookie).expect(429);
  });
});
