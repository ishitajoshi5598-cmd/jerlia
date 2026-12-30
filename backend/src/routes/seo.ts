import { Router } from "express";
import { prisma } from "../lib/prisma";
import { isSiteIndexable } from "../lib/siteIndexable";
import {
  CATEGORY_SLUGS,
  categoryPath,
  isCategorySlug,
  productPath,
  type CategorySlug,
} from "../lib/categories";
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
  "/wedding-rings",
  "/necklaces",
  "/bracelets",
  "/earrings",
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
        select: {
          slug: true,
          createdAt: true,
          category: { select: { slug: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.customPage.findMany({
        where: { isPublished: true },
        select: { slug: true, updatedAt: true },
        orderBy: { id: "asc" },
      }),
    ]);

    const base = siteUrl();
    // Empty categories are never listed in the sitemap, so search engines do
    // not discover a category page that has no pieces yet.
    const newestByCategory = new Map<CategorySlug, string>();
    for (const product of products) {
      if (isCategorySlug(product.category.slug) && !newestByCategory.has(product.category.slug)) {
        newestByCategory.set(product.category.slug, product.createdAt.toISOString().slice(0, 10));
      }
    }
    const categoryPages = CATEGORY_SLUGS.filter((slug) => newestByCategory.has(slug)).map((slug) => ({
      loc: `${base}/${slug}`,
      lastmod: newestByCategory.get(slug),
    }));

    const entries: { loc: string; lastmod?: string }[] = [
      ...PUBLIC_PAGE_PATHS.filter((path) => !(CATEGORY_SLUGS as readonly string[]).includes(path.slice(1))).map(
        (pagePath) => ({ loc: `${base}${pagePath === "/" ? "/" : pagePath}` })
      ),
      ...categoryPages,
      ...customPages.map((page) => ({
        loc: `${base}/pages/${encodeURIComponent(page.slug)}`,
        lastmod: page.updatedAt.toISOString().slice(0, 10),
      })),
      ...products
        .filter((product) => isCategorySlug(product.category.slug))
        .map((product) => ({
          loc: `${base}${productPath(product.category.slug as CategorySlug, encodeURIComponent(product.slug))}`,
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
// the home page and product pages here; the SPA keeps serving everyone else.
seoRouter.get("/", (_req, res) => {
  res.type("text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300");
  res.send(renderPreviewHtml(homePreviewMeta(siteUrl()), { noindex: !isSiteIndexable() }));
});

// Product detail preview under any of the four category paths.
for (const categorySlug of CATEGORY_SLUGS) {
  seoRouter.get(`${categoryPath(categorySlug)}/:slug`, async (req, res, next) => {
    try {
      const parsed = productSlugSchema.safeParse(req.params);
      const slug = parsed.success ? parsed.data.slug : "";
      const product = slug
        ? await prisma.product.findFirst({
            where: { slug, isActive: true, category: { slug: categorySlug } },
            select: {
              name: true,
              slug: true,
              description: true,
              category: { select: { slug: true } },
              images: { select: { url: true }, orderBy: { sortOrder: "asc" }, take: 1 },
            },
          })
        : null;

      const base = siteUrl();
      const meta = product
        ? ringPreviewMeta({ ...product, categorySlug }, base)
        : missingRingPreviewMeta(slug || "unknown", base, categorySlug);
      res.type("text/html; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=300");
      // Missing and inactive products are a real 404 and are never indexable.
      res
        .status(product ? 200 : 404)
        .send(renderPreviewHtml(meta, { noindex: !product || !isSiteIndexable() }));
    } catch (err) {
      next(err);
    }
  });
}
