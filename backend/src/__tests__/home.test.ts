import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import { disconnectTestDb, prisma, resetAndSeedTestDb } from "./helpers";
import { resetLoginRateLimit } from "../lib/loginRateLimit";
import { HOME_SETTINGS_DEFAULTS } from "../lib/homeSettings";

let app: import("express").Express;
let uploadDir: string;

const ADMIN_EMAIL = "admin@example.com";
const ADMIN_PASSWORD = "TestAdminPass123!";
const ADMIN_PASSWORD_HASH = bcrypt.hashSync(ADMIN_PASSWORD, 4);

const TEST_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZKxkAAAAASUVORK5CYII=",
  "base64"
);
const TEST_MP4 = Buffer.concat([
  Buffer.from([0x00, 0x00, 0x00, 0x18]),
  Buffer.from("ftypisom"),
  Buffer.alloc(16),
]);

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

describe("Home page content, reviews and uploads", () => {
  beforeAll(async () => {
    uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), "jerlia-home-uploads-"));
    process.env.UPLOAD_DIR = uploadDir;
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
    delete process.env.UPLOAD_DIR;
    await fs.rm(uploadDir, { recursive: true, force: true });
    await disconnectTestDb();
  });

  it("serves default editable home content and about draft without any seeded reviews", async () => {
    const res = await request(app).get("/api/home").expect(200);
    expect(res.body.settings).toMatchObject({
      announcementEnabled: true,
      announcementText: "Insured shipping to the USA · Duties included at checkout",
      announcementLinkLabel: null,
      announcementLinkUrl: null,
      heroImageUrl: null,
      heroVideoUrl: null,
      heroPosterUrl: null,
      heroImageFocusX: "center",
      heroImageFocusY: "center",
      heroHeadline: HOME_SETTINGS_DEFAULTS.heroHeadline,
      craftHeadline: "The art of the setting",
      valuesHeadline: "Made with care, shipped with confidence",
      valuesItemOne: "Handcrafted in India",
      valuesItemTwo: "Insured shipping to the USA",
      valuesItemThree: "Duties included at checkout",
      badgeText: HOME_SETTINGS_DEFAULTS.badgeText,
      quoteText: HOME_SETTINGS_DEFAULTS.quoteText,
      quoteImageUrl: HOME_SETTINGS_DEFAULTS.quoteImageUrl,
      newsletterImageUrl: HOME_SETTINGS_DEFAULTS.newsletterImageUrl,
    });
    expect(res.body.settings.styleTiles.map((t: { style: string }) => t.style)).toEqual([
      "SOLITAIRE",
      "HALO",
      "VINTAGE",
      "BAND",
      "STACKABLE",
    ]);
    expect(
      res.body.settings.styleTiles.every(
        (t: { imageUrl: unknown }) =>
          typeof t.imageUrl === "string" && t.imageUrl.startsWith("/uploads/")
      )
    ).toBe(true);
    expect(res.body.settings.galleryTiles).toEqual([]);
    expect(res.body.reviews).toEqual([]);

    const about = await request(app).get("/api/about").expect(200);
    expect(about.body.page.title).toBe("About Jerlia");
    expect(about.body.page.content.length).toBeGreaterThan(40);
  });

  it("protects admin home, review, newsletter and video upload endpoints", async () => {
    const checks = [
      request(app).get("/api/admin/home"),
      request(app).patch("/api/admin/home").send({ heroHeadline: "Hack" }),
      request(app).get("/api/admin/reviews"),
      request(app).post("/api/admin/reviews").send({ name: "A", rating: 5, text: "Hi" }),
      request(app).get("/api/admin/newsletter"),
      request(app).get("/api/admin/newsletter/export"),
      request(app).post("/api/admin/uploads/video"),
    ];
    for (const res of await Promise.all(checks)) {
      expect(res.status).toBe(401);
    }
  });

  it("lets an admin edit home content with CSRF and validation, reflected publicly", async () => {
    const { cookie, csrfToken } = await loginAsAdmin();
    const patch = (body: Record<string, unknown>, csrf = true) => {
      const req = request(app).patch("/api/admin/home").set("Cookie", cookie);
      return (csrf ? req.set("X-CSRF-Token", csrfToken) : req).send(body);
    };

    await patch({ heroHeadline: "New headline" }, false).expect(403);
    await patch({}).expect(400);
    await patch({ heroHeadline: "   " }).expect(400);
    await patch({ heroHeadline: "x".repeat(121) }).expect(400);
    await patch({ heroImageUrl: "https://example.com/ring.jpg" }).expect(400);
    await patch({ heroImageUrl: "/uploads/../secret.png" }).expect(400);
    await patch({ announcementLinkUrl: "javascript:alert(1)" }).expect(400);
    await patch({ announcementLinkUrl: "//evil.example/path" }).expect(400);

    const updated = await patch({
      announcementEnabled: false,
      announcementText: "  Free insured shipping  ",
      announcementLinkLabel: "Read more",
      announcementLinkUrl: "/shipping",
      heroHeadline: "  A new kind of ring  ",
      heroLine: "Made slowly, worn daily.",
      heroPrimaryCtaLabel: "Explore rings",
      statementLead: "Considered by design,",
      statementItalic: "made to last.",
      statementBody: "A quieter kind of luxury.",
      craftHeadline: "The art of the setting",
      craftParagraphOne: "First paragraph.",
      craftParagraphTwo: "Second paragraph.",
      valuesHeadline: "Made with care",
      valuesItemOne: "Point one",
      valuesItemTwo: "Point two",
      valuesItemThree: "Point three",
      aboutTitle: "Our story",
      aboutDraft: "First paragraph.\n\nSecond paragraph.",
    }).expect(200);
    expect(updated.body.settings).toMatchObject({
      announcementEnabled: false,
      announcementText: "Free insured shipping",
      announcementLinkLabel: "Read more",
      announcementLinkUrl: "/shipping",
      heroHeadline: "A new kind of ring",
      heroPrimaryCtaLabel: "Explore rings",
      aboutTitle: "Our story",
    });

    const publicRes = await request(app).get("/api/home").expect(200);
    expect(publicRes.body.settings).toMatchObject({
      announcementEnabled: false,
      announcementText: "Free insured shipping",
      heroHeadline: "A new kind of ring",
    });

    const about = await request(app).get("/api/about").expect(200);
    expect(about.body.page).toMatchObject({
      title: "Our story",
      content: "First paragraph.\n\nSecond paragraph.",
    });

    // Optional link fields can be cleared back to null.
    const cleared = await patch({ announcementLinkLabel: "", announcementLinkUrl: null }).expect(200);
    expect(cleared.body.settings.announcementLinkLabel).toBeNull();
    expect(cleared.body.settings.announcementLinkUrl).toBeNull();

    // Style tiles must be 4-5 unique real style values.
    const tile = { style: "SOLITAIRE", name: "Solitaire", imageUrl: null };
    await patch({ styleTiles: [tile, tile, tile, tile] }).expect(400);
    await patch({ styleTiles: [tile, tile, { ...tile, style: "HALO" }, { ...tile, style: "BAND" }] }).expect(400);
    await patch({
      styleTiles: [tile, { ...tile, style: "HALO" }, { ...tile, style: "BAND" }],
    }).expect(400);
    await patch({
      styleTiles: [
        tile,
        { ...tile, style: "HALO" },
        { ...tile, style: "BAND" },
        { ...tile, style: "VINTAGE" },
        { ...tile, style: "STACKABLE" },
      ],
    }).expect(200);
  });

  it("validates and stores gallery tiles for the home and rings editorial grids", async () => {
    const { cookie, csrfToken } = await loginAsAdmin();
    const patch = (body: Record<string, unknown>) =>
      request(app)
        .patch("/api/admin/home")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send(body);

    const tile = {
      id: "tile-1",
      imageUrl: "/uploads/lifestyle-1.jpg",
      linkUrl: "/rings?stone=EMERALD",
      label: "The emerald edit",
      enabled: true,
    };

    // Invalid links, media paths, oversized sets, duplicate ids and incomplete enabled tiles fail.
    await patch({ galleryTiles: [{ ...tile, linkUrl: "javascript:alert(1)" }] }).expect(400);
    await patch({ galleryTiles: [{ ...tile, linkUrl: "//evil.example/path" }] }).expect(400);
    await patch({ galleryTiles: [{ ...tile, imageUrl: "https://example.com/tile.jpg" }] }).expect(400);
    await patch({ galleryTiles: [{ ...tile, imageUrl: "/uploads/../secret.jpg" }] }).expect(400);
    await patch({ galleryTiles: [{ ...tile, imageUrl: null }] }).expect(400);
    await patch({ galleryTiles: [{ ...tile, label: "" }] }).expect(400);
    await patch({
      galleryTiles: [
        tile,
        { ...tile, id: "tile-2" },
        { ...tile, id: "tile-3" },
        { ...tile, id: "tile-4" },
        { ...tile, id: "tile-5" },
      ],
    }).expect(400);
    await patch({ galleryTiles: [tile, { ...tile }] }).expect(400);

    // Disabled draft tiles may be incomplete.
    const stored = await patch({
      galleryTiles: [
        tile,
        { id: "tile-2", imageUrl: null, linkUrl: null, label: null, enabled: false },
        {
          id: "tile-3",
          imageUrl: "/uploads/lifestyle-3.jpg",
          linkUrl: "/rings/luna-halo-diamond-ring",
          label: "  The solitaire story  ",
          enabled: true,
        },
      ],
    }).expect(200);
    expect(stored.body.settings.galleryTiles).toEqual([
      tile,
      { id: "tile-2", imageUrl: null, linkUrl: null, label: null, enabled: false },
      {
        id: "tile-3",
        imageUrl: "/uploads/lifestyle-3.jpg",
        linkUrl: "/rings/luna-halo-diamond-ring",
        label: "The solitaire story",
        enabled: true,
      },
    ]);

    const publicRes = await request(app).get("/api/home").expect(200);
    expect(publicRes.body.settings.galleryTiles).toHaveLength(3);
    expect(publicRes.body.settings.galleryTiles[0]).toEqual(tile);

    // Existing style-tile rules are unaffected.
    const cleared = await patch({ galleryTiles: [] }).expect(200);
    expect(cleared.body.settings.galleryTiles).toEqual([]);
  });

  it("validates and stores the hero image focus axes", async () => {
    const { cookie, csrfToken } = await loginAsAdmin();
    const patch = (body: Record<string, unknown>) =>
      request(app)
        .patch("/api/admin/home")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send(body);

    await patch({ heroImageFocusX: "middle" }).expect(400);
    await patch({ heroImageFocusY: "up" }).expect(400);

    for (const heroImageFocusX of ["left", "center", "right"]) {
      for (const heroImageFocusY of ["top", "center", "bottom"]) {
        const res = await patch({ heroImageFocusX, heroImageFocusY }).expect(200);
        expect(res.body.settings).toMatchObject({ heroImageFocusX, heroImageFocusY });
      }
    }

    const publicRes = await request(app).get("/api/home").expect(200);
    expect(publicRes.body.settings).toMatchObject({
      heroImageFocusX: "right",
      heroImageFocusY: "bottom",
    });
  });

  it("requires a poster image whenever a hero video is set", async () => {
    const { cookie, csrfToken } = await loginAsAdmin();
    const patch = (body: Record<string, unknown>) =>
      request(app)
        .patch("/api/admin/home")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send(body);

    await patch({ heroVideoUrl: "/uploads/hero.mp4", heroPosterUrl: null }).expect(400);

    const withPoster = await patch({
      heroVideoUrl: "/uploads/hero.mp4",
      heroPosterUrl: "/uploads/poster.jpg",
    }).expect(200);
    expect(withPoster.body.settings.heroVideoUrl).toBe("/uploads/hero.mp4");
    expect(withPoster.body.settings.heroPosterUrl).toBe("/uploads/poster.jpg");

    // Clearing the poster while the video remains is rejected.
    await patch({ heroPosterUrl: null }).expect(400);

    // Clearing both together is allowed.
    const cleared = await patch({ heroVideoUrl: null, heroPosterUrl: null }).expect(200);
    expect(cleared.body.settings.heroVideoUrl).toBeNull();
    expect(cleared.body.settings.heroPosterUrl).toBeNull();
  });

  it("keeps reviews hidden until approved and supports admin moderation", async () => {
    const { cookie, csrfToken } = await loginAsAdmin();
    const auth = (req: request.Test) =>
      req.set("Cookie", cookie).set("X-CSRF-Token", csrfToken);

    await request(app)
      .post("/api/admin/reviews")
      .set("Cookie", cookie)
      .send({ name: "No CSRF", rating: 5, text: "Lovely ring." })
      .expect(403);

    await auth(
      request(app).post("/api/admin/reviews").send({ name: "A", rating: 6, text: "Too many stars." })
    ).expect(400);
    await auth(
      request(app).post("/api/admin/reviews").send({ name: "A", rating: 5, text: "   " })
    ).expect(400);

    const created = await auth(
      request(app).post("/api/admin/reviews").send({
        name: "  Priya S.  ",
        city: "Austin",
        rating: 5,
        text: "  The setting is even lovelier in person.  ",
      })
    ).expect(201);
    expect(created.body.review).toMatchObject({
      name: "Priya S.",
      city: "Austin",
      rating: 5,
      text: "The setting is even lovelier in person.",
      approved: false,
    });

    const id = created.body.review.id as number;

    // Unapproved reviews never appear publicly.
    let home = await request(app).get("/api/home").expect(200);
    expect(home.body.reviews).toEqual([]);

    const adminList = await request(app)
      .get("/api/admin/reviews")
      .set("Cookie", cookie)
      .expect(200);
    expect(adminList.body.reviews).toHaveLength(1);

    const approved = await auth(
      request(app).patch(`/api/admin/reviews/${id}`).send({ approved: true })
    ).expect(200);
    expect(approved.body.review.approved).toBe(true);

    home = await request(app).get("/api/home").expect(200);
    expect(home.body.reviews).toHaveLength(1);
    expect(home.body.reviews[0]).toMatchObject({
      name: "Priya S.",
      city: "Austin",
      rating: 5,
      text: "The setting is even lovelier in person.",
    });

    await auth(
      request(app).patch(`/api/admin/reviews/${id}`).send({ approved: false, city: "" })
    ).expect(200);
    home = await request(app).get("/api/home").expect(200);
    expect(home.body.reviews).toEqual([]);

    await request(app).delete(`/api/admin/reviews/${id}`).set("Cookie", cookie).expect(403);
    await auth(request(app).delete(`/api/admin/reviews/${id}`)).expect(204);
    await auth(request(app).delete(`/api/admin/reviews/${id}`)).expect(404);
  });

  it("accepts MP4 video uploads up to 15 MB and keeps image uploads at 5 MB", async () => {
    const { cookie, csrfToken } = await loginAsAdmin();
    const uploadVideo = (buf: Buffer, filename = "hero.mp4", contentType = "video/mp4", csrf = true) => {
      const req = request(app)
        .post("/api/admin/uploads/video")
        .set("Cookie", cookie)
        .attach("video", buf, { filename, contentType });
      return (csrf ? req.set("X-CSRF-Token", csrfToken) : req);
    };

    await uploadVideo(TEST_MP4, "hero.mp4", "video/mp4", false).expect(403);

    const ok = await uploadVideo(TEST_MP4, "../../hero.mp4").expect(201);
    expect(ok.body.filename).toMatch(/^[a-z0-9]+-[a-f0-9]{32}\.mp4$/);
    expect(ok.body.url).toBe(`/uploads/${ok.body.filename}`);
    expect(ok.body.mimeType).toBe("video/mp4");
    expect(ok.body.url).not.toContain("..");

    const stored = await fs.readFile(path.join(uploadDir, ok.body.filename));
    expect(stored.equals(TEST_MP4)).toBe(true);
    const served = await request(app).get(ok.body.url).expect(200);
    expect(served.headers["content-type"]).toContain("video/mp4");

    // Fake MP4 and missing file are rejected without writing anything.
    const before = (await fs.readdir(uploadDir)).length;
    const fake = await uploadVideo(Buffer.from("not a real video"), "fake.mp4").expect(400);
    expect(fake.body.error).toMatch(/MP4/i);
    await request(app)
      .post("/api/admin/uploads/video")
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrfToken)
      .expect(400);
    expect((await fs.readdir(uploadDir)).length).toBe(before);

    // Videos over 15 MB are rejected with a video-specific message.
    const hugeVideo = Buffer.alloc(15 * 1024 * 1024 + 1);
    TEST_MP4.copy(hugeVideo);
    const tooBigVideo = await uploadVideo(hugeVideo, "huge.mp4").expect(413);
    expect(tooBigVideo.body.error).toMatch(/15 MB/i);
    expect((await fs.readdir(uploadDir)).length).toBe(before);

    // Existing image upload limit remains 5 MB.
    const tooBigImage = Buffer.alloc(5 * 1024 * 1024 + 1);
    TEST_PNG.copy(tooBigImage);
    const imageRes = await request(app)
      .post("/api/admin/uploads")
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrfToken)
      .attach("image", tooBigImage, { filename: "huge.png", contentType: "image/png" })
      .expect(413);
    expect(imageRes.body.error).toMatch(/5 MB/i);
    expect((await fs.readdir(uploadDir)).length).toBe(before);

    // An uploaded image can be saved into the home settings.
    const image = await request(app)
      .post("/api/admin/uploads")
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrfToken)
      .attach("image", TEST_PNG, { filename: "hero.png", contentType: "image/png" })
      .expect(201);
    const saved = await request(app)
      .patch("/api/admin/home")
      .set("Cookie", cookie)
      .set("X-CSRF-Token", csrfToken)
      .send({ heroImageUrl: image.body.url })
      .expect(200);
    expect(saved.body.settings.heroImageUrl).toBe(image.body.url);
  });
});
