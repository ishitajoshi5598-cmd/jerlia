import { Router } from "express";
import { prisma } from "../lib/prisma";
import { isSiteIndexable } from "../lib/siteIndexable";

export const seoRouter = Router();

/** Public pages that belong in the sitemap (private/transactional routes never do). */
export const PUBLIC_PAGE_PATHS = [
  "/",
  "/rings",
  "/shapes",
  "/about",
  "/contact",
  "/shipping",
  "/returns",
  "/terms",
  "/privacy",
  "/ring-size-guide",
] as const;

function siteUrl(): string {
  const configured = process.env.SITE_URL?.trim() || process.env.FRONTEND_URL?.trim() || "http://localhost:8080";
  return configured.replace(/\/+$/, "");
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

seoRouter.get("/robots.txt", (_req, res) => {
  const base = siteUrl();
  const indexable = isSiteIndexable();
  const lines = [
    "User-agent: *",
    // Demo mode keeps the whole site out of search engines; private routes are
    // disallowed either way.
    indexable ? "Allow: /" : "Disallow: /",
    "Disallow: /admin",
    "Disallow: /cart",
    "Disallow: /checkout",
    "Disallow: /track",
    "Disallow: /order-confirmation/",
    "",
    ...(indexable ? [`Sitemap: ${base}/sitemap.xml`, ""] : []),
  ];
  res.type("text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300");
  res.send(lines.join("\n"));
});

seoRouter.get("/sitemap.xml", async (_req, res, next) => {
  try {
    const products = await prisma.product.findMany({
      where: { isActive: true },
      select: { slug: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });

    const base = siteUrl();
    const newest = products[0]?.createdAt.toISOString().slice(0, 10);
    const entries: { loc: string; lastmod?: string }[] = [
      ...PUBLIC_PAGE_PATHS.map((pagePath) =>
        pagePath === "/rings" && newest
          ? { loc: `${base}/rings`, lastmod: newest }
          : { loc: `${base}${pagePath === "/" ? "/" : pagePath}` }
      ),
      ...products.map((product) => ({
        loc: `${base}/rings/${encodeURIComponent(product.slug)}`,
        lastmod: product.createdAt.toISOString().slice(0, 10),
      })),
    ];

    const body = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...entries.map((entry) =>
        [
          "  <url>",
          `    <loc>${escapeXml(entry.loc)}</loc>`,
          ...(entry.lastmod ? [`    <lastmod>${entry.lastmod}</lastmod>`] : []),
          "  </url>",
        ].join("\n")
      ),
      "</urlset>",
      "",
    ].join("\n");

    res.type("application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=300");
    res.send(body);
  } catch (err) {
    next(err);
  }
});
