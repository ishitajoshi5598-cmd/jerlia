import { Router } from "express";
import { Prisma, Style } from "@prisma/client";
import { loadSearchableRings, matchRings, matchTerms } from "../lib/productSearch";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";
import { productListQuerySchema, productSlugSchema, productSuggestQuerySchema } from "./productSchemas";

import { productCaratWhere, productMetalWhere } from "../lib/productFilters";
import { publicProductSelect as listSelect } from "../lib/productSelect";

export const productsRouter = Router();

productsRouter.get("/", async (req, res, next) => {
  try {
    const q = productListQuerySchema.parse(req.query);

    const andClauses: Prisma.ProductWhereInput[] = [];
    if (q.metal) andClauses.push(productMetalWhere(q.metal));
    if (q.carat) andClauses.push(productCaratWhere(q.carat));
    if (q.setting) andClauses.push({ isSetting: true });
    if (q.shape) {
      andClauses.push(
        q.setting
          ? { OR: [{ shape: q.shape }, { settingShapes: { has: q.shape } }] }
          : { shape: q.shape }
      );
    }
    if (q.search) {
      const found = matchRings(await loadSearchableRings(), q.search);
      andClauses.push({ id: { in: found.map((ring) => ring.id) } });
    }

    const where: Prisma.ProductWhereInput = {
      isActive: true,
      ...(q.category ? { category: { slug: q.category } } : {}),
      ...(q.stone ? { stone: q.stone } : {}),
      ...(q.style ? { style: q.style } : {}),
      ...(q.madeToOrder !== undefined ? { madeToOrder: q.madeToOrder } : {}),
      ...(q.minPrice !== undefined || q.maxPrice !== undefined
        ? {
            basePrice: {
              ...(q.minPrice !== undefined ? { gte: q.minPrice } : {}),
              ...(q.maxPrice !== undefined ? { lte: q.maxPrice } : {}),
            },
          }
        : {}),
      ...(q.size ? { variants: { some: { ringSize: q.size, stock: { gt: 0 } } } } : {}),
      ...(andClauses.length > 0 ? { AND: andClauses } : {}),
    };

    const orderBy: Prisma.ProductOrderByWithRelationInput =
      q.sort === "price_asc"
        ? { basePrice: "asc" }
        : q.sort === "price_desc"
          ? { basePrice: "desc" }
          : { createdAt: "desc" };

    const page = q.page;
    const limit = q.limit;
    const skip = (page - 1) * limit;

    const [total, items] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({ where, orderBy, skip, take: limit, select: listSelect }),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.json({ items, total, page, totalPages });
  } catch (err) {
    next(err);
  }
});

const SUGGESTED_RINGS = 5;

// What the search box shows while a customer types.
productsRouter.get("/suggest", async (req, res, next) => {
  try {
    const { q } = productSuggestQuerySchema.parse(req.query);
    const rings = await loadSearchableRings();
    const found = matchRings(rings, q);
    const ids = found.slice(0, SUGGESTED_RINGS).map((ring) => ring.id);
    const details = await prisma.product.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        name: true,
        slug: true,
        basePrice: true,
        isSetting: true,
        shape: true,
        category: { select: { slug: true, sizeType: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
      },
    });
    const byId = new Map(details.map((ring) => [ring.id, ring]));
    res.json({
      terms: matchTerms(rings, q),
      rings: ids.flatMap((id) => {
        const ring = byId.get(id);
        if (!ring) return [];
        const { images, category, ...rest } = ring;
        return [
          {
            ...rest,
            categorySlug: category.slug,
            sizeType: category.sizeType,
            imageUrl: images[0]?.url ?? null,
          },
        ];
      }),
      total: found.length,
    });
  } catch (err) {
    next(err);
  }
});

productsRouter.get("/featured", async (_req, res, next) => {
  try {
    const items = await prisma.product.findMany({
      where: { isActive: true, isFeatured: true },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: listSelect,
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

productsRouter.get("/:slug", async (req, res, next) => {
  try {
    const { slug } = productSlugSchema.parse(req.params);

    const product = await prisma.product.findFirst({
      where: { slug, isActive: true },
      select: listSelect,
    });

    if (!product) {
      throw new ApiError(404, "Product not found");
    }

    const related = await prisma.product.findMany({
      where: {
        isActive: true,
        id: { not: product.id },
        category: { slug: product.category.slug },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: listSelect,
    });

    const sameStyle = related.filter((p) => p.style === product.style);
    const others = related.filter((p) => p.style !== product.style);
    const relatedRings = [...sameStyle, ...others].slice(0, 4);

    const explicitPairings = await prisma.productPairing.findMany({
      where: {
        productId: product.id,
        pairedProductId: { not: product.id },
        pairedProduct: { isActive: true },
      },
      orderBy: { sortOrder: "asc" },
      take: 4,
      select: { pairedProduct: { select: listSelect } },
    });

    let pairsWith = explicitPairings.map((pairing) => pairing.pairedProduct);
    if (pairsWith.length === 0 && (product.category.slug === "rings" || product.category.slug === "wedding-rings")) {
      pairsWith = await prisma.product.findMany({
        where: {
          isActive: true,
          id: { not: product.id },
          // A ring pairs with a wedding ring or a plain band it can be made to match.
          OR: [
            { category: { slug: "wedding-rings" } },
            { category: { slug: "rings" }, style: { in: [Style.BAND, Style.STACKABLE] } },
          ],
          AND: {
            OR: [
              { metal: product.metal },
              { optionGroups: { some: { options: { some: { value: product.metal, enabled: true } } } } },
            ],
          },
        },
        orderBy: { createdAt: "desc" },
        take: 4,
        select: listSelect,
      });
    }

    res.json({ product: { ...product, relatedRings, pairsWith } });
  } catch (err) {
    next(err);
  }
});

