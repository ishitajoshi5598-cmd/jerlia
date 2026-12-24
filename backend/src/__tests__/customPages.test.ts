import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { disconnectTestDb, prisma, resetAndSeedTestDb } from "./helpers";
import { resetLoginRateLimit } from "../lib/loginRateLimit";

let app: import("express").Express;
let cookie: string;
let csrf: string;

const EMAIL = "admin@example.com";
const PASSWORD = "TestAdminPass123!";
const PAGE = { slug: "our-workshop", title: "Our workshop", content: "Hello from the bench." };

type Method = "get" | "post" | "patch" | "delete";
const admin = (method: Method, path = "") =>
  request(app)[method](`/api/admin/pages${path}`).set("Cookie", cookie).set("X-CSRF-Token", csrf);

describe("Custom pages", () => {
  beforeAll(async () => {
    await resetAndSeedTestDb();
    app = (await import("../app")).createApp();
  });

  beforeEach(async () => {
    resetLoginRateLimit();
    await resetAndSeedTestDb();
    await prisma.adminUser.create({
      data: { email: EMAIL, passwordHash: bcrypt.hashSync(PASSWORD, 4) },
    });
    const res = await request(app)
      .post("/api/admin/auth/login")
      .send({ email: EMAIL, password: PASSWORD })
      .expect(200);
    cookie = String(res.headers["set-cookie"][0]).split(";")[0];
    csrf = res.body.csrfToken;
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("needs a signed-in admin and a CSRF token", async () => {
    await request(app).get("/api/admin/pages").expect(401);
    await request(app).post("/api/admin/pages").send(PAGE).expect(401);
    await request(app).post("/api/admin/pages").set("Cookie", cookie).send(PAGE).expect(403);
    const { body } = await admin("post").send(PAGE).expect(201);
    await request(app)
      .patch(`/api/admin/pages/${body.page.id}`)
      .set("Cookie", cookie)
      .send({ title: "x" })
      .expect(403);
    await request(app).delete(`/api/admin/pages/${body.page.id}`).set("Cookie", cookie).expect(403);
    expect(await prisma.customPage.count()).toBe(1);
  });

  it("keeps a page private until it is published, and hides it again", async () => {
    const { body } = await admin("post").send(PAGE).expect(201);
    expect(body.page).toMatchObject({ ...PAGE, isPublished: false, showInFooter: true });
    await request(app).get("/api/pages/our-workshop").expect(404);
    expect((await request(app).get("/api/pages").expect(200)).body.pages).toEqual([]);
    expect((await request(app).get("/sitemap.xml")).text).not.toContain("/pages/our-workshop");

    await admin("patch", `/${body.page.id}`).send({ isPublished: true }).expect(200);
    const live = await request(app).get("/api/pages/our-workshop").expect(200);
    expect(live.body.page).toMatchObject(PAGE);
    expect(live.body.page).not.toHaveProperty("id");
    expect((await request(app).get("/api/pages")).body.pages).toEqual([
      { slug: PAGE.slug, title: PAGE.title },
    ]);
    expect((await request(app).get("/sitemap.xml")).text).toContain("/pages/our-workshop");

    // Out of the footer, but still open to anyone with the address.
    await admin("patch", `/${body.page.id}`).send({ showInFooter: false }).expect(200);
    expect((await request(app).get("/api/pages")).body.pages).toEqual([]);
    await request(app).get("/api/pages/our-workshop").expect(200);

    await admin("patch", `/${body.page.id}`).send({ isPublished: false }).expect(200);
    await request(app).get("/api/pages/our-workshop").expect(404);
  });

  it("validates input and refuses a duplicate address", async () => {
    for (const bad of [
      { ...PAGE, title: " " },
      { ...PAGE, content: "" },
      { ...PAGE, slug: "Our Workshop" },
      { ...PAGE, slug: "../admin" },
      { ...PAGE, title: "x".repeat(121) },
    ]) {
      await admin("post").send(bad).expect(400);
    }
    await admin("post").send(PAGE).expect(201);
    await admin("post").send(PAGE).expect(409);
    const other = await admin("post")
      .send({ ...PAGE, slug: "other" })
      .expect(201);
    await admin("patch", `/${other.body.page.id}`).send({ slug: PAGE.slug }).expect(409);
    await admin("patch", `/${other.body.page.id}`).send({}).expect(400);
  });

  it("deletes a page", async () => {
    const { body } = await admin("post")
      .send({ ...PAGE, isPublished: true })
      .expect(201);
    await admin("delete", `/${body.page.id}`).expect(204);
    await admin("get", `/${body.page.id}`).expect(404);
    await admin("delete", `/${body.page.id}`).expect(404);
    await request(app).get("/api/pages/our-workshop").expect(404);
  });
});
