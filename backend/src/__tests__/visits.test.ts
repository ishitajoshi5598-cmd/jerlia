import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { disconnectTestDb, prisma, resetAndSeedTestDb } from "./helpers";
import { resetVisitRateLimit, VISIT_RATE_LIMIT_MAX } from "../lib/visitRateLimit";
import { istDayKey, visitorHash, visitSalt } from "../lib/visitPrivacy";
import { resetLoginRateLimit } from "../lib/loginRateLimit";

const ADMIN_EMAIL = "admin@example.com";
const ADMIN_PASSWORD = "TestAdminPass123!";
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
const OTHER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15";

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

describe("anonymous visit counter", () => {
  beforeAll(async () => {
    await resetAndSeedTestDb();
    const mod = await import("../app");
    app = mod.createApp();
  });

  beforeEach(async () => {
    resetVisitRateLimit();
    resetLoginRateLimit();
    await prisma.storeVisit.deleteMany();
    await prisma.adminUser.deleteMany();
    await prisma.adminUser.create({
      data: { email: ADMIN_EMAIL, passwordHash: bcrypt.hashSync(ADMIN_PASSWORD, 4) },
    });
  });

  afterAll(async () => {
    await prisma.storeVisit.deleteMany();
    await disconnectTestDb();
  });

  it("stores only the day, path and hash - never IP or user agent", async () => {
    await request(app)
      .post("/api/visit")
      .set("User-Agent", BROWSER_UA)
      .send({ path: "/rings?shape=OVAL#top" })
      .expect(204);

    const rows = await prisma.storeVisit.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0].path).toBe("/rings");
    expect(Object.keys(rows[0]).sort()).toEqual(["createdAt", "day", "id", "path", "visitorHash"]);
    const serialized = JSON.stringify(rows[0]);
    expect(serialized).not.toContain("127.0.0.1");
    expect(serialized).not.toContain("Mozilla");
  });

  it("ignores bots and admin paths", async () => {
    await request(app).post("/api/visit").set("User-Agent", "Googlebot/2.1").send({ path: "/rings" }).expect(204);
    await request(app).post("/api/visit").set("User-Agent", BROWSER_UA).send({ path: "/admin/products" }).expect(204);
    expect(await prisma.storeVisit.count()).toBe(0);
  });

  it("rotates the hash salt every IST day", () => {
    const today = istDayKey();
    const tomorrow = istDayKey(new Date(Date.now() + 86400000));
    expect(visitSalt(today)).not.toBe(visitSalt(tomorrow));
    expect(visitorHash("1.2.3.4", BROWSER_UA, today)).not.toBe(visitorHash("1.2.3.4", BROWSER_UA, tomorrow));
    expect(visitorHash("1.2.3.4", BROWSER_UA, today)).toBe(visitorHash("1.2.3.4", BROWSER_UA, today));
  });

  it("rate limits visit pings", async () => {
    for (let i = 0; i < VISIT_RATE_LIMIT_MAX; i++) {
      await request(app).post("/api/visit").set("User-Agent", BROWSER_UA).send({ path: "/" }).expect(204);
    }
    await request(app).post("/api/visit").set("User-Agent", BROWSER_UA).send({ path: "/" }).expect(429);
  });

  it("ignores an identical visit within 2 seconds", async () => {
    await request(app).post("/api/visit").set("User-Agent", BROWSER_UA).send({ path: "/rings" }).expect(204);
    await request(app).post("/api/visit").set("User-Agent", BROWSER_UA).send({ path: "/rings" }).expect(204);
    expect(await prisma.storeVisit.count()).toBe(1);
  });

  it("starts the counting window at the first recorded visit", async () => {
    const cookie = await loginAsAdmin();
    const from = encodeURIComponent(new Date(Date.now() - 30 * 86400000).toISOString());

    const empty = await request(app).get(`/api/admin/visits?from=${from}`).set("Cookie", cookie).expect(200);
    expect(empty.body.uniqueVisits).toBe(0);

    await request(app).post("/api/visit").set("User-Agent", BROWSER_UA).send({ path: "/" }).expect(204);
    const after = await request(app).get(`/api/admin/visits?from=${from}`).set("Cookie", cookie).expect(200);
    expect(after.body.uniqueVisits).toBe(1);
    // The window now starts at the first visit day, not 30 days ago.
    expect(new Date(after.body.windowFrom).getTime()).toBeGreaterThan(
      new Date(empty.body.windowFrom).getTime()
    );
  });

  it("counts unique visitors per day and recent visitors for admins only", async () => {
    await request(app).post("/api/visit").set("User-Agent", BROWSER_UA).send({ path: "/" }).expect(204);
    await request(app).post("/api/visit").set("User-Agent", BROWSER_UA).send({ path: "/rings" }).expect(204);
    await request(app).post("/api/visit").set("User-Agent", OTHER_UA).send({ path: "/" }).expect(204);

    await request(app).get("/api/admin/visits").expect(401);

    const cookie = await loginAsAdmin();
    const res = await request(app).get("/api/admin/visits").set("Cookie", cookie).expect(200);
    expect(res.body.uniqueVisits).toBe(2); // two distinct hashes, not three visits
    expect(res.body.visitorsNow).toBe(2);
  });
});
