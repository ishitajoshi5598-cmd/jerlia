import { Router } from "express";
import { prisma } from "../lib/prisma";
import { isSiteIndexable } from "../lib/siteIndexable";
import { productSlugSchema } from "./productSchemas";
import {
  homePreviewMeta,
  missingRingPreviewMeta,
  renderPreviewHtml,
  ringPreviewMeta,
} from "../lib/linkPreviews";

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
    const [products, customPages] = await Promise.all([
      prisma.product.findMany({
        where: { isActive: true },
        select: { slug: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.customPage.findMany({
        where: { isPublished: true },
        select: { slug: true, updatedAt: true },
        orderBy: { id: "asc" },
      }),
    ]);

    const base = siteUrl();
    const newest = products[0]?.createdAt.toISOString().slice(0, 10);
    const entries: { loc: string; lastmod?: string }[] = [
      ...PUBLIC_PAGE_PATHS.map((pagePath) =>
        pagePath === "/rings" && newest
          ? { loc: `${base}/rings`, lastmod: newest }
          : { loc: `${base}${pagePath === "/" ? "/" : pagePath}` }
      ),
      ...customPages.map((page) => ({
        loc: `${base}/pages/${encodeURIComponent(page.slug)}`,
        lastmod: page.updatedAt.toISOString().slice(0, 10),
      })),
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

// Server-rendered link previews. Production Nginx sends social preview bots for
// the home page and ring pages here (see frontend/nginx); the SPA keeps serving
// everyone else. The tags are the only thing bots without JS can read.
seoRouter.get("/", (_req, res) => {
  res.type("text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300");
  res.send(renderPreviewHtml(homePreviewMeta(siteUrl()), { noindex: !isSiteIndexable() }));
});

seoRouter.get("/rings/:slug", async (req, res, next) => {
  try {
    const parsed = productSlugSchema.safeParse(req.params);
    const slug = parsed.success ? parsed.data.slug : "";
    const product = slug
      ? await prisma.product.findFirst({
          where: { slug, isActive: true },
          select: {
            name: true,
            slug: true,
            description: true,
            images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
          },
        })
      : null;

    const base = siteUrl();
    const meta = product ? ringPreviewMeta(product, base) : missingRingPreviewMeta(slug || "unknown", base);
    res.type("text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=300");
    // Missing and inactive rings are a real 404 and are never indexable.
    res
      .status(product ? 200 : 404)
      .send(renderPreviewHtml(meta, { noindex: !product || !isSiteIndexable() }));
  } catch (err) {
    next(err);
  }
});
