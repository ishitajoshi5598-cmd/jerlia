import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { disconnectTestDb, prisma, resetAndSeedTestDb } from "./helpers";
import { resetLoginRateLimit } from "../lib/loginRateLimit";
import {
  DEFAULT_RING_PAGE_SECTIONS,
  parseRingPageSections,
  resolveDispatchDays,
  resolveTimelineSteps,
  serializePublicRingPageSections,
  type RingPageSections,
} from "../lib/ringPageSections";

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

function cloneSections(): RingPageSections {
  return {
    promise: {
      ...DEFAULT_RING_PAGE_SECTIONS.promise,
      boxItems: DEFAULT_RING_PAGE_SECTIONS.promise.boxItems.map((item) => ({ ...item })),
    },
    timeline: {
      ...DEFAULT_RING_PAGE_SECTIONS.timeline,
      steps: DEFAULT_RING_PAGE_SECTIONS.timeline.steps.map((step) => ({ ...step })),
    },
  };
}

function settingsPayload(ringPageSections: RingPageSections) {
  return {
    shippingFeeDollars: "0.00",
    importDutyPercent: "0",
    ringPageSections,
  };
}

let slugSeq = 0;
function productPayload(overrides: Record<string, unknown> = {}) {
  slugSeq += 1;
  const slug = `pairing-test-ring-${slugSeq}`;
  return {
    name: `Pairing Test Ring ${slugSeq}`,
    slug,
    description: "A ring used to test pairing and ring page sections.",
    basePriceDollars: "1000.00",
    metal: "YELLOW_GOLD",
    purity: "18K",
    stone: "DIAMOND",
    style: "SOLITAIRE",
    shape: "ROUND",
    weightGrams: "3.20",
    isFeatured: false,
    isActive: true,
    madeToOrder: true,
    dispatchDays: 12,
    images: [{ url: "/images/rings/alpha-diamond-solitaire-1.svg", altText: "Ring", metal: "YELLOW_GOLD" }],
    variants: [{ ringSize: "6", stock: 3, sku: `PAIR-${slugSeq}-6`, priceAdjustmentDollars: "0.00" }],
    optionGroups: [],
    pairIds: [],
    ...overrides,
  };
}

async function createProduct(
  admin: { cookie: string; csrfToken: string },
  overrides: Record<string, unknown> = {}
) {
  const res = await request(app)
    .post("/api/admin/products")
    .set("Cookie", admin.cookie)
    .set("X-CSRF-Token", admin.csrfToken)
    .send(productPayload(overrides));
  expect(res.status).toBe(201);
  return res.body.product as { id: number; slug: string };
}

describe("Ring page sections and pairing", () => {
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

  describe("defaults, visibility and timeline helpers", () => {
    it("uses safe defaults with only Ring box on and certificate off", () => {
      const parsed = parseRingPageSections(null);
      expect(parsed.promise.label).toBe("THE JERLIA PROMISE");
      expect(parsed.promise.heading).toBe("Crafted with patience. Made to be kept.");
      expect(parsed.promise.text).toBe("Every ring is checked by hand before it leaves us.");
      expect(parsed.promise.imageUrl).toBeNull();
      expect(parsed.promise.caption).toBe("At the bench, finishing your ring by hand.");
      expect(parsed.promise.boxItems.filter((item) => item.enabled).map((item) => item.label)).toEqual(["Ring box"]);
      expect(parsed.promise.boxItems.find((item) => item.icon === "certificate")).toMatchObject({
        label: "Certificate",
        enabled: false,
      });
      expect(parsed.timeline.steps.map((step) => step.timing)).toEqual([
        "TODAY",
        "WITHIN 24 HOURS",
        "{dispatchDays} DAYS",
        "INSURED & TRACKED",
      ]);
      expect(parsed.timeline.deliveryDaysText).toBe("7–10 business days");
    });

    it("hides the promise section only when there is no image and no enabled box item", () => {
      const sections = cloneSections();
      sections.promise.imageUrl = null;
      for (const item of sections.promise.boxItems) item.enabled = false;
      expect(serializePublicRingPageSections(sections).promise).toBeNull();

      const imageOnly = cloneSections();
      imageOnly.promise.imageUrl = "/uploads/example.jpg";
      for (const item of imageOnly.promise.boxItems) item.enabled = false;
      const imageOnlyPublic = serializePublicRingPageSections(imageOnly).promise;
      expect(imageOnlyPublic).not.toBeNull();
      expect(imageOnlyPublic?.imageUrl).toBe("/uploads/example.jpg");
      expect(imageOnlyPublic?.boxItems).toEqual([]);

      const itemOnly = cloneSections();
      itemOnly.promise.imageUrl = null;
      for (const item of itemOnly.promise.boxItems) item.enabled = false;
      itemOnly.promise.boxItems[1].enabled = true; // certificate explicitly switched on
      const itemOnlyPublic = serializePublicRingPageSections(itemOnly).promise;
      expect(itemOnlyPublic?.boxItems).toEqual([{ icon: "certificate", label: "Certificate" }]);
    });

    it("never exposes disabled box items, including certificate by default", () => {
      const publicPromise = serializePublicRingPageSections(parseRingPageSections(null)).promise;
      expect(publicPromise?.boxItems).toEqual([{ icon: "box", label: "Ring box" }]);
      expect(publicPromise?.boxItems.some((item) => item.icon === "certificate")).toBe(false);
    });

    it("falls back to the store default dispatch days and replaces timeline placeholders", () => {
      const sections = parseRingPageSections(null);
      expect(resolveDispatchDays(undefined, 15)).toBe(15);
      expect(resolveDispatchDays(0, 15)).toBe(15);
      expect(resolveDispatchDays(-3, 15)).toBe(15);
      expect(resolveDispatchDays(12, 15)).toBe(12);

      const made = resolveTimelineSteps(sections, true, 12);
      expect(made).toHaveLength(4);
      expect(made[2]).toEqual({
        timing: "12 DAYS",
        title: "We make it",
        text: "Handmade for you in about 12 days.",
      });
      expect(made[3].text).toBe("Insured delivery to the USA, usually 7–10 business days.");

      const fallback = resolveTimelineSteps(sections, true, 0);
      expect(fallback[2].timing).toBe("15 DAYS");
      expect(fallback[2].text).toContain("about 15 days");
    });

    it("shows ready-to-ship wording and omits the making step for in-stock rings", () => {
      const sections = parseRingPageSections(null);
      const steps = resolveTimelineSteps(sections, false, 12);
      expect(steps).toHaveLength(3);
      expect(steps.map((step) => step.title)).toEqual(["You choose", "We confirm", "It travels to you"]);
      expect(steps.map((step) => step.timing)).toEqual(["TODAY", "WITHIN 24 HOURS", "INSURED & TRACKED"]);
      expect(steps.some((step) => step.title === "We make it")).toBe(false);
    });

    it("keeps made-to-order steps intact and exposes the ready-to-ship contact line only for in-stock rings", () => {
      const sections = parseRingPageSections(null);
      const made = resolveTimelineSteps(sections, true, 12);
      expect(made.map((step) => step.timing)).toEqual(["TODAY", "WITHIN 24 HOURS", "12 DAYS", "INSURED & TRACKED"]);
      expect(made.map((step) => step.title)).toEqual(["You choose", "We confirm", "We make it", "It travels to you"]);

      const publicTimeline = serializePublicRingPageSections(sections).timeline;
      expect(publicTimeline.readyLabel).toBe("READY TO SHIP");
      expect(publicTimeline.contactLine).toBe(
        "Need a different size or a change? Contact us before production starts."
      );
      expect(publicTimeline.readyContactLine).toBe(
        "Need a different size or a change? Contact us before your ring is dispatched."
      );
      expect(publicTimeline.steps.map((step) => step.timing)).toEqual([
        "TODAY",
        "WITHIN 24 HOURS",
        "{dispatchDays} DAYS",
        "INSURED & TRACKED",
      ]);
    });
  });

  describe("public settings and admin settings API", () => {
    it("GET /api/settings exposes default ring page sections without disabled items", async () => {
      const res = await request(app).get("/api/settings").expect(200);
      const sections = res.body.settings.ringPageSections;
      expect(sections.promise.heading).toBe("Crafted with patience. Made to be kept.");
      expect(sections.promise.boxItems).toEqual([{ icon: "box", label: "Ring box" }]);
      expect(sections.timeline.label).toBe("MADE TO ORDER");
      expect(sections.timeline.readyLabel).toBe("READY TO SHIP");
      expect(sections.timeline.contactLine).toBe(
        "Need a different size or a change? Contact us before production starts."
      );
      expect(sections.timeline.readyContactLine).toBe(
        "Need a different size or a change? Contact us before your ring is dispatched."
      );
      expect(sections.timeline.heading).toBe("From your choice to your hand");
      expect(sections.timeline.deliveryDaysText).toBe("7–10 business days");
    });

    it("saves editable ring page content and hides the promise section when empty", async () => {
      const admin = await loginAsAdmin();
      const sections = cloneSections();
      sections.promise.imageUrl = "/uploads/example-craft.jpg";
      sections.promise.caption = "Inside the Jerlia box.";
      sections.promise.label = "THE JERLIA PROMISE";
      sections.promise.heading = "Made slowly. Kept forever.";
      sections.promise.text = "Checked by hand before it leaves us.";
      sections.promise.boxItems = [
        { icon: "box", label: "Ring box", enabled: true },
        { icon: "certificate", label: "Certificate", enabled: false },
        { icon: "cloth", label: "Polishing cloth", enabled: true },
      ];
      sections.timeline.steps[2].title = "We craft it";
      sections.timeline.defaultDispatchDays = 18;

      const patch = await request(app)
        .patch("/api/admin/settings")
        .set("Cookie", admin.cookie)
        .set("X-CSRF-Token", admin.csrfToken)
        .send(settingsPayload(sections))
        .expect(200);
      expect(patch.body.settings.ringPageSections.promise.boxItems).toHaveLength(3);
      expect(patch.body.settings.ringPageSections.promise.boxItems[1]).toMatchObject({
        icon: "certificate",
        enabled: false,
      });

      const adminGet = await request(app)
        .get("/api/admin/settings")
        .set("Cookie", admin.cookie)
        .expect(200);
      expect(adminGet.body.settings.ringPageSections.timeline.defaultDispatchDays).toBe(18);

      const publicGet = await request(app).get("/api/settings").expect(200);
      const publicPromise = publicGet.body.settings.ringPageSections.promise;
      expect(publicPromise.imageUrl).toBe("/uploads/example-craft.jpg");
      expect(publicPromise.boxItems).toEqual([
        { icon: "box", label: "Ring box" },
        { icon: "cloth", label: "Polishing cloth" },
      ]);
      expect(publicPromise.boxItems.some((item: { icon: string }) => item.icon === "certificate")).toBe(false);

      const empty = cloneSections();
      empty.promise.imageUrl = null;
      for (const item of empty.promise.boxItems) item.enabled = false;
      await request(app)
        .patch("/api/admin/settings")
        .set("Cookie", admin.cookie)
        .set("X-CSRF-Token", admin.csrfToken)
        .send(settingsPayload(empty))
        .expect(200);
      const hiddenGet = await request(app).get("/api/settings").expect(200);
      expect(hiddenGet.body.settings.ringPageSections.promise).toBeNull();
    });

    it("validates ring page settings input", async () => {
      const admin = await loginAsAdmin();
      const patch = (ringPageSections: unknown) =>
        request(app)
          .patch("/api/admin/settings")
          .set("Cookie", admin.cookie)
          .set("X-CSRF-Token", admin.csrfToken)
          .send({
            shippingFeeDollars: "0.00",
            importDutyPercent: "0",
            ringPageSections,
          });

      const badImage = cloneSections();
      badImage.promise.imageUrl = "https://example.com/image.jpg";
      await patch(badImage).expect(400);

      const dupIcons = cloneSections();
      dupIcons.promise.boxItems[1].icon = "box";
      await patch(dupIcons).expect(400);

      const tooMany = cloneSections();
      (tooMany.promise.boxItems as unknown[]).push({ icon: "box", label: "Extra", enabled: false });
      await patch(tooMany).expect(400);

      const badDays = cloneSections();
      badDays.timeline.steps[2].timing = "DAYS";
      badDays.timeline.defaultDispatchDays = 91;
      await patch(badDays).expect(400);

      const missingStep = cloneSections();
      missingStep.timeline.steps = missingStep.timeline.steps.slice(0, 3);
      await patch(missingStep).expect(400);
    });
  });

  describe("product pairing API", () => {
    it("lists only active other products for the admin selector", async () => {
      const admin = await loginAsAdmin();
      const alpha = await prisma.product.findUniqueOrThrow({ where: { slug: "alpha-diamond-solitaire" } });
      const res = await request(app)
        .get(`/api/admin/products/pairing-options?excludeId=${alpha.id}`)
        .set("Cookie", admin.cookie)
        .expect(200);
      const ids = res.body.items.map((item: { id: number }) => item.id);
      expect(ids).not.toContain(alpha.id);
      expect(res.body.items.some((item: { slug: string }) => item.slug === "delta-sapphire-vintage")).toBe(false);
      expect(res.body.items.some((item: { slug: string }) => item.slug === "beta-emerald-halo")).toBe(true);
    });

    it("validates max 4, no self, active only and unknown product ids", async () => {
      const admin = await loginAsAdmin();
      const alpha = await prisma.product.findUniqueOrThrow({ where: { slug: "alpha-diamond-solitaire" } });
      const delta = await prisma.product.findUniqueOrThrow({ where: { slug: "delta-sapphire-vintage" } });

      const patch = (pairIds: number[]) =>
        request(app)
          .patch(`/api/admin/products/${alpha.id}`)
          .set("Cookie", admin.cookie)
          .set("X-CSRF-Token", admin.csrfToken)
          .send({ pairIds });

      await patch([2, 3, 4, 5, 6]).expect(400);
      await patch([2, 2]).expect(400);
      await patch([alpha.id]).expect(400);
      await patch([delta.id]).expect(400);
      await patch([999999]).expect(400);
    });

    it("returns chosen active pairings in saved order and excludes inactive products", async () => {
      const admin = await loginAsAdmin();
      const alpha = await prisma.product.findUniqueOrThrow({ where: { slug: "alpha-diamond-solitaire" } });
      const beta = await prisma.product.findUniqueOrThrow({ where: { slug: "beta-emerald-halo" } });
      const gamma = await prisma.product.findUniqueOrThrow({ where: { slug: "gamma-ruby-band" } });

      const saved = await request(app)
        .patch(`/api/admin/products/${alpha.id}`)
        .set("Cookie", admin.cookie)
        .set("X-CSRF-Token", admin.csrfToken)
        .send({ pairIds: [gamma.id, beta.id] })
        .expect(200);
      expect(saved.body.product.pairings.map((p: { pairedProduct: { slug: string } }) => p.pairedProduct.slug)).toEqual([
        "gamma-ruby-band",
        "beta-emerald-halo",
      ]);

      let detail = await request(app).get("/api/products/alpha-diamond-solitaire").expect(200);
      expect(detail.body.product.pairsWith.map((p: { slug: string }) => p.slug)).toEqual([
        "gamma-ruby-band",
        "beta-emerald-halo",
      ]);

      await request(app)
        .post(`/api/admin/products/${gamma.id}/deactivate`)
        .set("Cookie", admin.cookie)
        .set("X-CSRF-Token", admin.csrfToken)
        .expect(200);

      detail = await request(app).get("/api/products/alpha-diamond-solitaire").expect(200);
      expect(detail.body.product.pairsWith.map((p: { slug: string }) => p.slug)).toEqual(["beta-emerald-halo"]);
    });

    it("saves pairings on product create with at most 4", async () => {
      const admin = await loginAsAdmin();
      const beta = await prisma.product.findUniqueOrThrow({ where: { slug: "beta-emerald-halo" } });
      const gamma = await prisma.product.findUniqueOrThrow({ where: { slug: "gamma-ruby-band" } });
      const created = await createProduct(admin, { pairIds: [beta.id, gamma.id] });
      const detail = await request(app)
        .get(`/api/admin/products/${created.id}`)
        .set("Cookie", admin.cookie)
        .expect(200);
      expect(detail.body.product.pairings).toHaveLength(2);
    });

    it("falls back to active BAND/STACKABLE rings in the same metal, excluding self, and caps at 4", async () => {
      const admin = await loginAsAdmin();
      const alpha = await prisma.product.findUniqueOrThrow({ where: { slug: "alpha-diamond-solitaire" } });

      // Not eligible: solitaire same metal, band in another metal, inactive band same metal.
      await createProduct(admin, { style: "SOLITAIRE", metal: "YELLOW_GOLD" });
      await createProduct(admin, { style: "BAND", metal: "WHITE_GOLD" });
      await createProduct(admin, { style: "BAND", metal: "YELLOW_GOLD", isActive: false });
      const bands: { id: number; slug: string }[] = [];
      for (let i = 0; i < 5; i += 1) {
        bands.push(
          await createProduct(admin, {
            style: i % 2 === 0 ? "BAND" : "STACKABLE",
            metal: "YELLOW_GOLD",
          })
        );
      }

      const fallback = await request(app).get("/api/products/alpha-diamond-solitaire").expect(200);
      const pairsWith = fallback.body.product.pairsWith as Array<{
        id: number;
        slug: string;
        style: string;
        metal: string;
      }>;
      expect(pairsWith).toHaveLength(4);
      expect(pairsWith.some((p) => p.id === alpha.id)).toBe(false);
      expect(pairsWith.every((p) => p.metal === "YELLOW_GOLD")).toBe(true);
      expect(pairsWith.every((p) => p.style === "BAND" || p.style === "STACKABLE")).toBe(true);
      const activeBandSlugs = new Set(bands.map((band) => band.slug));
      expect(pairsWith.every((p) => activeBandSlugs.has(p.slug))).toBe(true);
    });

    it("returns no fallback pairings when no matching active rings exist", async () => {
      const detail = await request(app).get("/api/products/alpha-diamond-solitaire").expect(200);
      expect(detail.body.product.pairsWith).toEqual([]);
    });
  });
});
