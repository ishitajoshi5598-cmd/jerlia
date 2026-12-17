import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { disconnectTestDb, prisma, resetAndSeedTestDb } from "./helpers";
import { resetLoginRateLimit } from "../lib/loginRateLimit";
import { NEWSLETTER_CONSENT_TEXT } from "../lib/newsletter";
import {
  NEWSLETTER_RATE_LIMIT_MAX,
  resetNewsletterRateLimit,
} from "../lib/newsletterRateLimit";

let app: import("express").Express;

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

describe("Newsletter signup and admin export", () => {
  beforeAll(async () => {
    await resetAndSeedTestDb();
    const mod = await import("../app");
    app = mod.createApp();
  });

  beforeEach(async () => {
    resetLoginRateLimit();
    resetNewsletterRateLimit();
    await resetAndSeedTestDb();
    await prisma.adminUser.create({
      data: { email: ADMIN_EMAIL, passwordHash: ADMIN_PASSWORD_HASH },
    });
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("validates email and consent, stores normalized subscribers with consent text", async () => {
    await request(app).post("/api/newsletter").send({ email: "not-an-email", consent: true }).expect(400);
    await request(app).post("/api/newsletter").send({ email: "a@example.com" }).expect(400);
    await request(app)
      .post("/api/newsletter")
      .send({ email: "a@example.com", consent: false })
      .expect(400);
    expect(await prisma.newsletterSubscriber.count()).toBe(0);

    const res = await request(app)
      .post("/api/newsletter")
      .send({ email: "  Reader@Example.COM  ", consent: true })
      .expect(200);
    expect(res.body).toEqual({ subscribed: true });

    const rows = await prisma.newsletterSubscriber.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0].email).toBe("reader@example.com");
    expect(rows[0].consentText).toBe(NEWSLETTER_CONSENT_TEXT);
    expect(rows[0].createdAt).toBeInstanceOf(Date);
  });

  it("treats double submits and duplicates as idempotent success", async () => {
    const first = await request(app)
      .post("/api/newsletter")
      .send({ email: "repeat@example.com", consent: true })
      .expect(200);
    const second = await request(app)
      .post("/api/newsletter")
      .send({ email: "REPEAT@example.com", consent: true })
      .expect(200);
    expect(first.body).toEqual({ subscribed: true });
    expect(second.body).toEqual({ subscribed: true });

    const rows = await prisma.newsletterSubscriber.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0].email).toBe("repeat@example.com");
  });

  it("rate-limits signup attempts per client", async () => {
    for (let i = 0; i < NEWSLETTER_RATE_LIMIT_MAX; i += 1) {
      await request(app)
        .post("/api/newsletter")
        .send({ email: `reader${i}@example.com`, consent: true })
        .expect(200);
    }

    const blocked = await request(app)
      .post("/api/newsletter")
      .send({ email: "extra@example.com", consent: true })
      .expect(429);
    expect(blocked.body.error).toMatch(/too many/i);
    expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
    expect(await prisma.newsletterSubscriber.count()).toBe(NEWSLETTER_RATE_LIMIT_MAX);

    resetNewsletterRateLimit();
    await request(app)
      .post("/api/newsletter")
      .send({ email: "after-reset@example.com", consent: true })
      .expect(200);
  });

  it("lists subscribers in admin and exports CSV with escaping", async () => {
    await request(app)
      .post("/api/newsletter")
      .send({ email: "first@example.com", consent: true })
      .expect(200);
    await request(app)
      .post("/api/newsletter")
      .send({ email: "second@example.com", consent: true })
      .expect(200);

    // Endpoints are admin-only.
    await request(app).get("/api/admin/newsletter").expect(401);
    await request(app).get("/api/admin/newsletter/export").expect(401);

    const { cookie } = await loginAsAdmin();
    const list = await request(app)
      .get("/api/admin/newsletter")
      .set("Cookie", cookie)
      .expect(200);
    expect(list.body.total).toBe(2);
    expect(list.body.subscribers.map((s: { email: string }) => s.email)).toEqual([
      "second@example.com",
      "first@example.com",
    ]);
    expect(list.body.subscribers[0].consentText).toBe(NEWSLETTER_CONSENT_TEXT);

    const csv = await request(app)
      .get("/api/admin/newsletter/export")
      .set("Cookie", cookie)
      .expect(200);
    expect(csv.headers["content-type"]).toContain("text/csv");
    expect(csv.headers["content-disposition"]).toContain("jerlia-newsletter-subscribers.csv");
    const lines = csv.text.trim().split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe('"email","createdAt","consentText"');
    expect(lines[1]).toContain('"first@example.com"');
    expect(lines[1]).toContain(`"${NEWSLETTER_CONSENT_TEXT}"`);

    // A comma inside the stored consent text is CSV-quoted correctly.
    await prisma.newsletterSubscriber.update({
      where: { email: "first@example.com" },
      data: { consentText: 'Yes, "really", subscribe' },
    });
    const csvWithQuote = await request(app)
      .get("/api/admin/newsletter/export")
      .set("Cookie", cookie)
      .expect(200);
    expect(csvWithQuote.text).toContain('"Yes, ""really"", subscribe"');
  });
});
