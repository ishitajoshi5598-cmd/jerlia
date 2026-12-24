import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import request from "supertest";
import bcrypt from "bcryptjs";
import { disconnectTestDb, prisma, resetAndSeedTestDb } from "./helpers";
import { resetLoginRateLimit } from "../lib/loginRateLimit";
import { POLICY_PAGE_SEEDS } from "../lib/policyDrafts";

let app: import("express").Express;

const ADMIN_EMAIL = "admin@example.com";
const ADMIN_PASSWORD = "TestAdminPass123!";
const ADMIN_PASSWORD_HASH = bcrypt.hashSync(ADMIN_PASSWORD, 4);
const DRAFT_MARKER = "[DRAFT - REVIEW WITH LAWYER]";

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

describe("Editable policy pages", () => {
  beforeAll(async () => {
    await resetAndSeedTestDb();
    const mod = await import("../app");
    app = mod.createApp();
  });

  beforeEach(async () => {
    resetLoginRateLimit();
    await resetAndSeedTestDb();
    await prisma.adminUser.create({
      data: { email: ADMIN_EMAIL, passwordHash: ADMIN_PASSWORD_HASH },
    });
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("serves all five seeded draft policy pages publicly", async () => {
    const res = await request(app).get("/api/policies").expect(200);
    expect(res.body.pages).toHaveLength(5);
    expect(res.body.pages.map((page: { slug: string }) => page.slug)).toEqual([
      "shipping",
      "returns",
      "contact",
      "terms",
      "privacy",
    ]);
    for (const page of res.body.pages as Array<{
      title: string;
      description: string | null;
      content: string;
      updatedAt: string;
    }>) {
      expect(page.title.length).toBeGreaterThan(0);
      expect(page.description).toBeTruthy();
      expect(page.content).toContain(DRAFT_MARKER);
      expect(page.content).toMatch(/^## /m);
      expect(page.content).not.toMatch(/draft outline/i);
      expect(page.updatedAt).toBeTruthy();
    }

    const terms = await request(app).get("/api/policies/terms").expect(200);
    expect(terms.body.page).toMatchObject({ slug: "terms", title: "Terms and Conditions" });
    expect(terms.body.page.content).toContain(DRAFT_MARKER);

    const privacy = await request(app).get("/api/policies/privacy").expect(200);
    expect(privacy.body.page.title).toBe("Privacy Policy");
    expect(privacy.body.page.content).toContain(DRAFT_MARKER);

    // Unknown slugs are rejected; a valid slug with no row returns 404.
    await request(app).get("/api/policies/cookies").expect(400);
    await prisma.policyPage.delete({ where: { slug: "privacy" } });
    await request(app).get("/api/policies/privacy").expect(404);
  });

  it("ships the same text in the migration as in the seeds", () => {
    const sql = readFileSync(
      join(__dirname, "../../prisma/migrations/20261224180000_write_policy_pages/migration.sql"),
      "utf8"
    ).replace(/\r\n/g, "\n");
    for (const seed of POLICY_PAGE_SEEDS) {
      expect(sql).toContain(`$policy$${seed.content}$policy$`);
    }
    // Only untouched outlines are replaced, never text the owner wrote.
    expect(sql.match(/LIKE '%This is a draft outline only, not finished legal wording\.%'/g)).toHaveLength(5);
  });

  it("lets an authenticated admin edit policies with CSRF and validation, reflected publicly", async () => {
    await request(app).get("/api/admin/policies").expect(401);
    const { cookie, csrfToken } = await loginAsAdmin();

    const list = await request(app)
      .get("/api/admin/policies")
      .set("Cookie", cookie)
      .expect(200);
    expect(list.body.pages).toHaveLength(5);

    const original = await request(app)
      .get("/api/admin/policies/shipping")
      .set("Cookie", cookie)
      .expect(200);
    expect(original.body.page.slug).toBe("shipping");
    expect(original.body.page.content).toContain(DRAFT_MARKER);

    const patch = (slug: string, body: Record<string, unknown>, csrf = true) => {
      const req = request(app).patch(`/api/admin/policies/${slug}`).set("Cookie", cookie);
      return (csrf ? req.set("X-CSRF-Token", csrfToken) : req).send(body);
    };

    await patch("shipping", { title: "Updated Shipping" }, false).expect(403);
    await patch("shipping", {}).expect(400);
    await patch("shipping", { title: "   " }).expect(400);
    await patch("shipping", { content: "   " }).expect(400);
    await patch("shipping", { title: "x".repeat(121) }).expect(400);
    await patch("shipping", { description: "x".repeat(301) }).expect(400);
    await patch("cookies", { title: "Cookies" }).expect(400);

    const unchanged = await request(app).get("/api/policies/shipping").expect(200);
    expect(unchanged.body.page.title).toBe("Shipping");
    expect(unchanged.body.page.content).toContain(DRAFT_MARKER);

    const updated = await patch("shipping", {
      title: "Shipping Policy (Updated)",
      description: "  Updated shipping description.  ",
      content: "  Updated shipping content for customers.  ",
    }).expect(200);
    expect(updated.body.page).toMatchObject({
      slug: "shipping",
      title: "Shipping Policy (Updated)",
      description: "Updated shipping description.",
      content: "Updated shipping content for customers.",
    });

    const publicUpdated = await request(app).get("/api/policies/shipping").expect(200);
    expect(publicUpdated.body.page).toMatchObject({
      title: "Shipping Policy (Updated)",
      description: "Updated shipping description.",
      content: "Updated shipping content for customers.",
    });

    // A description can be cleared back to null.
    const cleared = await patch("shipping", { description: "   " }).expect(200);
    expect(cleared.body.page.description).toBeNull();
    const publicCleared = await request(app).get("/api/policies/shipping").expect(200);
    expect(publicCleared.body.page.description).toBeNull();

    // A valid slug whose row was removed returns 404 on edit.
    await prisma.policyPage.delete({ where: { slug: "contact" } });
    await patch("contact", { title: "Contact us" }).expect(404);
  });
});
