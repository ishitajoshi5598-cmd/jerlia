import { Router } from "express";
import type { Prisma } from "@prisma/client";
import type { ProductTab } from "../lib/homeContent";
import { prisma } from "../lib/prisma";
import { getHomeSettings, serializeHomeSettings } from "../lib/homeSettings";
import {
  resolveBudgetTiles,
  resolveBuilderShapes,
  resolveMenuCounts,
  resolveShapeCounts,
} from "../lib/homeSections";
import { publicProductSelect } from "../lib/productSelect";
import { CATEGORY_RULES, CATEGORY_SLUGS } from "../lib/categories";

const activeMenuProductSelect = {
  basePrice: true,
  shape: true,
  style: true,
  metal: true,
  madeToOrder: true,
  optionGroups: {
    where: { options: { some: { enabled: true } } },
    select: {
      kind: true,
      options: {
        where: { enabled: true },
        select: { value: true },
      },
    },
  },
} as const;

const TAB_PRODUCT_LIMIT = 8;

/**
 * Home page merchandising (shape row, builder, tabs, signature spotlight) is
 * configured for rings, so it stays on the Rings category. Other categories
 * are surfaced through Shop by category and their own pages.
 */
const RINGS_ONLY = { category: { slug: "rings" } } as const;

type TabProduct = Prisma.ProductGetPayload<{ select: typeof publicProductSelect }>;

async function resolveProductTabs(tabs: ProductTab[]) {
  const resolved = await Promise.all(
    tabs.map(async (tab) => {
      let products: TabProduct[];

      if (tab.source === "PICKS") {
        const found = await prisma.product.findMany({
          where: { isActive: true, id: { in: tab.productIds }, ...RINGS_ONLY },
          select: publicProductSelect,
        });
        const byId = new Map(found.map((product) => [product.id, product]));
        products = tab.productIds
          .map((id) => byId.get(id))
          .filter((product): product is TabProduct => Boolean(product))
          .slice(0, TAB_PRODUCT_LIMIT);
      } else if (tab.source === "STYLE" && tab.style) {
        products = await prisma.product.findMany({
          where: { isActive: true, style: tab.style, ...RINGS_ONLY },
          orderBy: { createdAt: "desc" },
          take: TAB_PRODUCT_LIMIT,
          select: publicProductSelect,
        });
      } else if (tab.source === "BEST_SELLERS") {
        const bestSellers = await prisma.product.findMany({
          where: { isActive: true, badge: "BEST_SELLER", ...RINGS_ONLY },
          orderBy: { createdAt: "desc" },
          take: TAB_PRODUCT_LIMIT,
          select: publicProductSelect,
        });
        const featured = await prisma.product.findMany({
          where: { isActive: true, ...RINGS_ONLY },
          orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
          take: TAB_PRODUCT_LIMIT,
          select: publicProductSelect,
        });
        const seen = new Set(bestSellers.map((product) => product.id));
        products = [
          ...bestSellers,
          ...featured.filter((product) => !seen.has(product.id)),
        ].slice(0, TAB_PRODUCT_LIMIT);
      } else if (tab.source === "READY_TO_SHIP") {
        products = await prisma.product.findMany({
          where: { isActive: true, madeToOrder: false, ...RINGS_ONLY },
          orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
          take: TAB_PRODUCT_LIMIT,
          select: publicProductSelect,
        });
      } else {
        products = await prisma.product.findMany({
          where: { isActive: true, ...RINGS_ONLY },
          orderBy: { createdAt: "desc" },
          take: TAB_PRODUCT_LIMIT,
          select: publicProductSelect,
        });
      }

      return { id: tab.id, label: tab.label, products };
    })
  );
  return resolved.filter((tab) => tab.products.length > 0);
}

async function resolveSignatureProduct(signatureProductId: number | null) {
  if (signatureProductId !== null) {
    return prisma.product.findFirst({
      where: { id: signatureProductId, isActive: true },
      select: publicProductSelect,
    });
  }
  const featured = await prisma.product.findFirst({
    where: { isActive: true, isFeatured: true, ...RINGS_ONLY },
    orderBy: { createdAt: "desc" },
    select: publicProductSelect,
  });
  if (featured) return featured;
  return prisma.product.findFirst({
    where: { isActive: true, ...RINGS_ONLY },
    orderBy: { createdAt: "desc" },
    select: publicProductSelect,
  });
}

export const homeRouter = Router();

const publicReviewSelect = {
  id: true,
  name: true,
  city: true,
  rating: true,
  text: true,
  createdAt: true,
} as const;

// Public home page content. Reviews are only ever returned once approved.
homeRouter.get("/", async (_req, res, next) => {
  try {
    const [settings, reviews, activeCatalog] = await Promise.all([
      getHomeSettings(),
      prisma.review.findMany({
        where: { approved: true },
        orderBy: { createdAt: "desc" },
        take: 24,
        select: publicReviewSelect,
      }),
      prisma.product.findMany({
        where: { isActive: true, ...RINGS_ONLY },
        select: activeMenuProductSelect,
      }),
    ]);
    const content = serializeHomeSettings(settings);
    const budgetTiles = resolveBudgetTiles(
      content.budgetTiles,
      activeCatalog.map((product) => product.basePrice)
    );
    const builderShapes = resolveBuilderShapes(activeCatalog.map((product) => product.shape));
    const shapes = resolveShapeCounts(activeCatalog.map((product) => product.shape));
    const menu = resolveMenuCounts(activeCatalog);
    const shapeCatalog = await prisma.product.findMany({
      where: { isActive: true, shape: { not: null }, ...RINGS_ONLY },
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      select: publicProductSelect,
    });
    const shapeProducts: Record<string, TabProduct> = {};
    for (const product of shapeCatalog) {
      if (product.shape && !shapeProducts[product.shape]) {
        shapeProducts[product.shape] = product;
      }
    }
    const [productTabs, signatureProduct, categories] = await Promise.all([
      resolveProductTabs(content.productTabs),
      resolveSignatureProduct(content.signatureProductId),
      prisma.category.findMany({
        where: { slug: { in: [...CATEGORY_SLUGS] } },
        orderBy: { id: "asc" },
        select: {
          slug: true,
          name: true,
          sizeType: true,
          _count: { select: { products: { where: { isActive: true } } } },
          products: {
            where: { isActive: true },
            orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
            take: 1,
            select: { images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } } },
          },
        },
      }),
    ]);
    const categoryCards = CATEGORY_SLUGS.map((slug) => {
      const row = categories.find((category) => category.slug === slug);
      const rule = CATEGORY_RULES[slug];
      return {
        slug,
        name: row?.name ?? rule.name,
        path: rule.path,
        sizeType: row?.sizeType ?? rule.sizeType,
        count: row?._count.products ?? 0,
        imageUrl: row?.products[0]?.images[0]?.url ?? null,
      };
    });
    res.json({
      settings: content,
      reviews,
      budgetTiles,
      builderShapes,
      shapes,
      shapeProducts,
      menu,
      productTabs,
      signatureProduct,
      categories: categoryCards,
    });
  } catch (err) {
    next(err);
  }
});

export const shapesRouter = Router();

shapesRouter.get("/", async (_req, res, next) => {
  try {
    const activeCatalog = await prisma.product.findMany({
      where: { isActive: true, ...RINGS_ONLY },
      select: { shape: true },
    });
    res.json({ shapes: resolveShapeCounts(activeCatalog.map((product) => product.shape)) });
  } catch (err) {
    next(err);
  }
});

export const aboutRouter = Router();

aboutRouter.get("/", async (_req, res, next) => {
  try {
    const settings = await getHomeSettings();
    res.json({
      page: {
        title: settings.aboutTitle,
        content: settings.aboutDraft,
        updatedAt: settings.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});
