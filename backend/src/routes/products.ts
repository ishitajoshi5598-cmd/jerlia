import { Router } from "express";
import { Prisma, Style } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";
import { productListQuerySchema, productSlugSchema } from "./productSchemas";

export const productsRouter = Router();

const listSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  basePrice: true,
  metal: true,
  purity: true,
  stone: true,
  shape: true,
  style: true,
  weightGrams: true,
  onHandImageUrl: true,
  badge: true,
  compareAtPrice: true,
  isFeatured: true,
  madeToOrder: true,
  dispatchDays: true,
  createdAt: true,
  category: { select: { name: true, slug: true } },
  images: {
    select: { url: true, altText: true, metal: true, sortOrder: true },
    orderBy: { sortOrder: "asc" as const },
  },
  variants: {
    select: { id: true, ringSize: true, stock: true, sku: true, priceAdjustment: true },
    orderBy: { ringSize: "asc" as const },
  },
  optionGroups: {
    where: { options: { some: { enabled: true } } },
    select: {
      kind: true,
      label: true,
      sortOrder: true,
      options: {
        where: { enabled: true },
        select: { value: true, label: true, priceAdjustment: true, sortOrder: true },
        orderBy: { sortOrder: "asc" as const },
      },
    },
    orderBy: { sortOrder: "asc" as const },
  },
} satisfies Prisma.ProductSelect;

productsRouter.get("/", async (req, res, next) => {
  try {
    const q = productListQuerySchema.parse(req.query);

    const orSearch = q.search
      ? [
          { name: { contains: q.search, mode: "insensitive" as const } },
          { description: { contains: q.search, mode: "insensitive" as const } },
          ...(["SOLITAIRE", "HALO", "BAND", "VINTAGE", "STACKABLE"].includes(q.search.toUpperCase())
            ? [{ style: q.search.toUpperCase() as Style }]
            : []),
        ]
      : null;

    const where: Prisma.ProductWhereInput = {
      isActive: true,
      ...(q.category ? { category: { slug: q.category } } : {}),
      ...(q.metal ? { metal: q.metal } : {}),
      ...(q.stone ? { stone: q.stone } : {}),
      ...(q.shape ? { shape: q.shape } : {}),
      ...(q.style ? { style: q.style } : {}),
      ...(q.minPrice !== undefined || q.maxPrice !== undefined
        ? {
            basePrice: {
              ...(q.minPrice !== undefined ? { gte: q.minPrice } : {}),
              ...(q.maxPrice !== undefined ? { lte: q.maxPrice } : {}),
            },
          }
        : {}),
      ...(q.size ? { variants: { some: { ringSize: q.size, stock: { gt: 0 } } } } : {}),
      ...(orSearch ? { OR: orSearch } : {}),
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
    if (pairsWith.length === 0) {
      pairsWith = await prisma.product.findMany({
        where: {
          isActive: true,
          id: { not: product.id },
          metal: product.metal,
          style: { in: [Style.BAND, Style.STACKABLE] },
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

