import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { disconnectTestDb, prisma, resetAndSeedTestDb } from "./helpers";
import { resetLoginRateLimit } from "../lib/loginRateLimit";
import {
  DEFAULT_ANNOUNCEMENT_MESSAGES,
  DEFAULT_FAQS,
  DEFAULT_HERO_SLIDES,
  DEFAULT_JERLIA_WAY,
  DEFAULT_PRODUCT_TABS,
  DEFAULT_TRUST_ITEMS,
  parseHeroSlides,
  parseMomentsMosaic,
  parseTrustItems,
  resolveVisibleMosaic,
  type HeroSlide,
} from "../lib/homeContent";
import {
  announcementMessageSchema,
  faqItemSchema,
  heroSlideSchema,
  momentPhotoSchema,
  productTabSchema,
  updateHomeSettingsSchema,
} from "../routes/homeSchemas";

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

const validSlide = (overrides: Partial<HeroSlide> = {}) => ({
  ...DEFAULT_HERO_SLIDES[0],
  ...overrides,
});

describe("Midnight Sapphire home content validation", () => {
  it("keeps defaults for the trust marquee, tabs, FAQ and Jerlia Way", () => {
    expect(DEFAULT_TRUST_ITEMS).toEqual([
      "Insured shipping to the USA",
      "Duties included at checkout",
      "Made to order in about 15 days",
      "Engraving available",
    ]);
    expect(DEFAULT_ANNOUNCEMENT_MESSAGES).toHaveLength(3);
    expect(DEFAULT_PRODUCT_TABS.map((tab) => tab.label)).toEqual([
      "New in",
      "Best sellers",
      "Engagement",
      "Bands",
    ]);
    expect(DEFAULT_FAQS).toHaveLength(5);
    expect(DEFAULT_JERLIA_WAY).toHaveLength(4);
    expect(DEFAULT_JERLIA_WAY[2].title).toContain("15 days");
  });

  it("validates hero slides: up to three, unique ids and a poster for video", () => {
    expect(heroSlideSchema.safeParse(validSlide()).success).toBe(true);
    expect(
      heroSlideSchema.safeParse(
        validSlide({ videoUrl: "/uploads/clip.mp4", posterUrl: null })
      ).success
    ).toBe(false);
    expect(
      heroSlideSchema.safeParse(
        validSlide({
          videoUrl: "/uploads/clip.mp4",
          posterUrl: "/uploads/poster.jpg",
          imageUrl: null,
        })
      ).success
    ).toBe(true);
    expect(heroSlideSchema.safeParse(validSlide({ primaryCtaUrl: "javascript:alert(1)" })).success).toBe(
      false
    );

    const slides = [
      validSlide({ id: "a" }),
      validSlide({ id: "b" }),
      validSlide({ id: "c" }),
    ];
    expect(updateHomeSettingsSchema.safeParse({ heroSlides: slides }).success).toBe(true);
    expect(
      updateHomeSettingsSchema.safeParse({ heroSlides: [...slides, validSlide({ id: "d" })] }).success
    ).toBe(false);
    expect(
      updateHomeSettingsSchema.safeParse({
        heroSlides: [validSlide({ id: "a" }), validSlide({ id: "a" })],
      }).success
    ).toBe(false);
    expect(parseHeroSlides(slides.slice(0, 1)).length).toBe(1);
  });

  it("validates trust items, announcements and FAQ bounds", () => {
    expect(updateHomeSettingsSchema.safeParse({ trustItems: DEFAULT_TRUST_ITEMS }).success).toBe(true);
    expect(updateHomeSettingsSchema.safeParse({ trustItems: [] }).success).toBe(false);
    expect(
      updateHomeSettingsSchema.safeParse({ trustItems: [...DEFAULT_TRUST_ITEMS, "One", "Two", "Three"] })
        .success
    ).toBe(false);
    expect(updateHomeSettingsSchema.safeParse({ trustItems: ["   "] }).success).toBe(false);
    expect(parseTrustItems([" Insured shipping to the USA "])).toEqual([
      "Insured shipping to the USA",
    ]);

    expect(announcementMessageSchema.safeParse(DEFAULT_ANNOUNCEMENT_MESSAGES[0]).success).toBe(true);
    expect(
      updateHomeSettingsSchema.safeParse({
        announcementMessages: [
          ...DEFAULT_ANNOUNCEMENT_MESSAGES,
          { ...DEFAULT_ANNOUNCEMENT_MESSAGES[0], id: "extra" },
        ],
      }).success
    ).toBe(false);
    expect(updateHomeSettingsSchema.safeParse({ announcementMessages: [] }).success).toBe(false);

    expect(faqItemSchema.safeParse({ id: "q", question: "?", answer: "Answer" }).success).toBe(true);
    expect(faqItemSchema.safeParse({ id: "q", question: "?", answer: "" }).success).toBe(false);
    expect(
      updateHomeSettingsSchema.safeParse({
        faqs: Array.from({ length: 9 }, (_, index) => ({
          id: `q-${index}`,
          question: "Question?",
          answer: "Answer",
        })),
      }).success
    ).toBe(false);
  });

  it("validates product tabs: four max, style and hand-picked requirements", () => {
    expect(productTabSchema.safeParse(DEFAULT_PRODUCT_TABS[0]).success).toBe(true);
    expect(
      productTabSchema.safeParse({
        id: "picks",
        label: "Picked",
        source: "PICKS",
        style: null,
        productIds: [],
      }).success
    ).toBe(false);
    expect(
      productTabSchema.safeParse({
        id: "picks",
        label: "Picked",
        source: "PICKS",
        style: null,
        productIds: [1, 2, 2],
      }).success
    ).toBe(false);
    expect(
      productTabSchema.safeParse({
        id: "style",
        label: "Style",
        source: "STYLE",
        style: null,
        productIds: [],
      }).success
    ).toBe(false);
    expect(
      updateHomeSettingsSchema.safeParse({
        productTabs: [
          ...DEFAULT_PRODUCT_TABS,
          { id: "extra", label: "Extra", source: "NEWEST", style: null, productIds: [] },
          { id: "extra-2", label: "Extra", source: "NEWEST", style: null, productIds: [] },
        ],
      }).success
    ).toBe(false);
  });

  it("hides the moments mosaic until at least three photos have images", () => {
    const photos = parseMomentsMosaic([
      { id: "one", imageUrl: "/uploads/a.jpg", linkUrl: "/rings?style=SOLITAIRE", alt: "A" },
      { id: "two", imageUrl: "/uploads/b.jpg", linkUrl: null, alt: "B" },
      { id: "three", imageUrl: "", linkUrl: null, alt: "C" },
      { id: "four", imageUrl: "/uploads/d.jpg", linkUrl: "/rings/ring-a", alt: "D" },
      { id: "five", imageUrl: "/uploads/e.jpg", linkUrl: null, alt: "E" },
      { id: "six", imageUrl: "/uploads/f.jpg", linkUrl: null, alt: "F" },
    ]);
    expect(photos).toHaveLength(5);
    expect(resolveVisibleMosaic(photos).map((photo) => photo.id)).toEqual([
      "one",
      "two",
      "four",
      "five",
    ]);
    expect(resolveVisibleMosaic(photos.slice(0, 2))).toEqual([]);
    expect(
      momentPhotoSchema.safeParse({ id: "x", imageUrl: "https://example.com/x.jpg" }).success
    ).toBe(false);
  });
});

describe("Admin home content route", () => {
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

  it("requires the signature product and hand-picked tabs to use active rings", async () => {
    const { cookie, csrfToken } = await loginAsAdmin();
    const patch = (body: Record<string, unknown>) =>
      request(app)
        .patch("/api/admin/home")
        .set("Cookie", cookie)
        .set("X-CSRF-Token", csrfToken)
        .send(body);

    const products = await prisma.product.findMany({
      where: { isActive: true },
      orderBy: { id: "asc" },
      take: 2,
      select: { id: true, name: true },
    });
    expect(products.length).toBe(2);
    const [activeProduct, inactiveTarget] = products;
    await prisma.product.update({
      where: { id: inactiveTarget.id },
      data: { isActive: false },
    });

    await patch({ signatureProductId: inactiveTarget.id }).expect(400);
    await patch({
      productTabs: [
        { id: "picks", label: "Picked", source: "PICKS", style: null, productIds: [inactiveTarget.id] },
      ],
    }).expect(400);

    const saved = await patch({
      signatureProductId: activeProduct.id,
      signatureStory: "Chosen for its quiet presence.",
      trustItems: DEFAULT_TRUST_ITEMS,
    }).expect(200);
    expect(saved.body.settings.signatureProductId).toBe(activeProduct.id);

    const home = await request(app).get("/api/home").expect(200);
    expect(home.body.signatureProduct.id).toBe(activeProduct.id);
    expect(home.body.settings.signatureStory).toBe("Chosen for its quiet presence.");
    expect(home.body.settings.trustItems).toEqual(DEFAULT_TRUST_ITEMS);
    expect(home.body.productTabs.map((tab: { label: string }) => tab.label)).toEqual([
      "New in",
      "Best sellers",
      "Engagement",
      "Bands",
    ]);
    expect(home.body.settings.momentsMosaic).toEqual(
      resolveVisibleMosaic(home.body.settings.momentsMosaic)
    );
  });
});
