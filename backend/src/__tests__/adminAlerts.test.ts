import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { disconnectTestDb, prisma, resetAndSeedTestDb } from "./helpers";
import { resetLoginRateLimit } from "../lib/loginRateLimit";

const ADMIN_EMAIL = "admin@example.com";
const ADMIN_PASSWORD = "TestAdminPass123!";

let app: import("express").Express;
const originalSecret = process.env.TRACKING_LINK_SECRET;
const originalAlertEmail = process.env.STORE_ALERT_EMAIL;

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

describe("admin launch alerts", () => {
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

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.TRACKING_LINK_SECRET;
    else process.env.TRACKING_LINK_SECRET = originalSecret;
    if (originalAlertEmail === undefined) delete process.env.STORE_ALERT_EMAIL;
    else process.env.STORE_ALERT_EMAIL = originalAlertEmail;
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("requires an admin session", async () => {
    await request(app).get("/api/admin/alerts").expect(401);
  });

  it("returns only booleans and counts, never the secret values", async () => {
    const secret = "super-secret-tracking-value-0123456789abcdef";
    process.env.TRACKING_LINK_SECRET = secret;
    process.env.STORE_ALERT_EMAIL = "alerts-person@example.com";
    const cookie = await loginAsAdmin();

    const res = await request(app).get("/api/admin/alerts").set("Cookie", cookie).expect(200);
    const body = JSON.stringify(res.body);
    expect(body).not.toContain(secret);
    expect(body).not.toContain("alerts-person@example.com");
    expect(res.body.trackingLinkSecret.ok).toBe(true);
    expect(res.body.storeAlertEmail.set).toBe(true);
    expect(typeof res.body.sellerDetails.complete).toBe("boolean");
    expect(typeof res.body.paymentProvider.fake).toBe("boolean");
    expect(typeof res.body.demoProducts.count).toBe("number");
    expect(typeof res.body.failedEmails.count).toBe("number");
  });

  it("flags a short tracking secret and a missing alert email", async () => {
    process.env.TRACKING_LINK_SECRET = "too-short";
    delete process.env.STORE_ALERT_EMAIL;
    const cookie = await loginAsAdmin();

    const res = await request(app).get("/api/admin/alerts").set("Cookie", cookie).expect(200);
    expect(res.body.trackingLinkSecret.ok).toBe(false);
    expect(res.body.storeAlertEmail.set).toBe(false);
  });

  it("counts active demo products", async () => {
    await prisma.product.updateMany({ data: { isActive: true } });
    const activeDemo = await prisma.product.count({
      where: { isActive: true, name: { startsWith: "DEMO" } },
    });
    const cookie = await loginAsAdmin();
    const res = await request(app).get("/api/admin/alerts").set("Cookie", cookie).expect(200);
    expect(res.body.demoProducts.count).toBe(activeDemo);
  });
});
