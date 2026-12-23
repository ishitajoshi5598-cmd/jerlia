import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { resetAndSeedTestDb, disconnectTestDb } from "./helpers";

let app: import("express").Express;

const previousIndexable = process.env.SITE_INDEXABLE;

function setIndexable(value: string | undefined) {
  if (value === undefined) delete process.env.SITE_INDEXABLE;
  else process.env.SITE_INDEXABLE = value;
}

describe("SEO routes", () => {
  beforeAll(async () => {
    await resetAndSeedTestDb();
    const mod = await import("../app");
    app = mod.createApp();
  });

  afterEach(() => {
    setIndexable(previousIndexable);
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("robots.txt keeps private routes out and disallows crawling in demo mode", async () => {
    setIndexable(undefined);
    const res = await request(app).get("/robots.txt").expect(200);
    const lines = res.text.split("\n");
    expect(res.headers["content-type"]).toMatch(/text\/plain/);
    expect(lines).toContain("User-agent: *");
    expect(lines).toContain("Disallow: /");
    expect(lines).not.toContain("Allow: /");
    expect(lines).toContain("Disallow: /admin");
    expect(lines).toContain("Disallow: /cart");
    expect(lines).toContain("Disallow: /checkout");
    expect(lines).toContain("Disallow: /track");
    expect(lines).toContain("Disallow: /order-confirmation/");
    expect(res.text).not.toContain("Sitemap:");
  });

  it("robots.txt allows crawling and lists the sitemap when SITE_INDEXABLE=true", async () => {
    setIndexable("true");
    const res = await request(app).get("/robots.txt").expect(200);
    const lines = res.text.split("\n");
    expect(lines).toContain("Allow: /");
    expect(lines).not.toContain("Disallow: /");
    expect(lines).toContain("Disallow: /admin");
    expect(lines).toContain("Disallow: /cart");
    expect(lines).toContain("Disallow: /checkout");
    expect(lines).toContain("Disallow: /track");
    expect(res.text).toMatch(/Sitemap: https?:\/\/.+\/sitemap\.xml/);
  });

  it("sitemap.xml lists public pages and only active rings, never private routes", async () => {
    const res = await request(app).get("/sitemap.xml").expect(200);
    expect(res.headers["content-type"]).toMatch(/application\/xml/);
    for (const publicPath of ["/shapes", "/about", "/contact", "/ring-size-guide", "/shipping", "/returns", "/terms", "/privacy"]) {
      expect(res.text).toContain(publicPath);
    }
    expect(res.text).toContain("/rings/alpha-diamond-solitaire");
    expect(res.text).toContain("/rings/beta-emerald-halo");
    expect(res.text).toContain("/rings/gamma-ruby-band");
    expect(res.text).not.toContain("delta-sapphire-vintage");
    expect(res.text).not.toContain("/admin");
    expect(res.text).not.toContain("/cart");
    expect(res.text).not.toContain("/checkout");
    expect(res.text).not.toContain("/track");
    expect(res.text).not.toContain("/order-confirmation");
  });

  it("exposes the flag to the storefront through the public settings endpoint", async () => {
    setIndexable(undefined);
    let res = await request(app).get("/api/settings").expect(200);
    expect(res.body.settings.siteIndexable).toBe(false);

    setIndexable("true");
    res = await request(app).get("/api/settings").expect(200);
    expect(res.body.settings.siteIndexable).toBe(true);
  });
});
