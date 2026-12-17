import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { resetAndSeedTestDb, disconnectTestDb } from "./helpers";

let app: import("express").Express;

describe("SEO routes", () => {
  beforeAll(async () => {
    await resetAndSeedTestDb();
    const mod = await import("../app");
    app = mod.createApp();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  it("robots.txt keeps private and transactional routes out of search engines", async () => {
    const res = await request(app).get("/robots.txt").expect(200);
    expect(res.headers["content-type"]).toMatch(/text\/plain/);
    expect(res.text).toContain("User-agent: *");
    expect(res.text).toContain("Disallow: /admin");
    expect(res.text).toContain("Disallow: /cart");
    expect(res.text).toContain("Disallow: /checkout");
    expect(res.text).toContain("Disallow: /order-confirmation/");
    expect(res.text).toMatch(/Sitemap: https?:\/\/.+\/sitemap\.xml/);
  });

  it("sitemap.xml lists only active rings and never private routes", async () => {
    const res = await request(app).get("/sitemap.xml").expect(200);
    expect(res.headers["content-type"]).toMatch(/application\/xml/);
    expect(res.text).toContain("/rings/alpha-diamond-solitaire");
    expect(res.text).toContain("/rings/beta-emerald-halo");
    expect(res.text).toContain("/rings/gamma-ruby-band");
    expect(res.text).not.toContain("delta-sapphire-vintage");
    expect(res.text).not.toContain("/admin");
    expect(res.text).not.toContain("/cart");
    expect(res.text).not.toContain("/checkout");
    expect(res.text).not.toContain("/order-confirmation");
  });
});
