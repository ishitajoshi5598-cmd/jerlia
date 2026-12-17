import { Router } from "express";
import { prisma } from "../lib/prisma";

export const seoRouter = Router();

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
  res.type("text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300");
  res.send(
    [
      "User-agent: *",
      "Allow: /",
      "Disallow: /admin",
      "Disallow: /cart",
      "Disallow: /checkout",
      "Disallow: /order-confirmation/",
      "",
      `Sitemap: ${base}/sitemap.xml`,
      "",
    ].join("\n")
  );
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
      { loc: `${base}/` },
      { loc: `${base}/rings`, ...(newest ? { lastmod: newest } : {}) },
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
