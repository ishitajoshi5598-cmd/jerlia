import { Router } from "express";
import { Prisma, type ProductOptionGroupKind } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";
import { requireCsrf } from "../lib/adminAuth";
import {
  ensureCategories,
  getCategoryRules,
  validateCategoryProduct,
} from "../lib/categories";
import {
  adminBulkProductsSchema,
  adminPairingOptionsQuerySchema,
  adminProductListQuerySchema,
  adminProductParamsSchema,
  createProductSchema,
  updateProductSchema,
} from "./adminSchemas";

export const adminProductsRouter = Router();

const adminProductSelect = {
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
  sideStones: true,
  bandWidthMm: true,
  settingHeightMm: true,
  hsCode: true,
  onHandImageUrl: true,
  videoUrl: true,
  detailBoxes: true,
  isSetting: true,
  settingShapes: true,
  badge: true,
  compareAtPrice: true,
  isFeatured: true,
  isActive: true,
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
    select: {
      kind: true,
      label: true,
      sortOrder: true,
      options: {
        select: { value: true, label: true, priceAdjustment: true, enabled: true, sortOrder: true },
        orderBy: { sortOrder: "asc" as const },
      },
    },
    orderBy: { sortOrder: "asc" as const },
  },
  pairings: {
    select: {
      sortOrder: true,
      pairedProduct: { select: { id: true, name: true, slug: true, metal: true, style: true, isActive: true } },
    },
    orderBy: { sortOrder: "asc" as const },
  },
} satisfies Prisma.ProductSelect;

type OptionInput = {
  value: string;
  label: string;
  priceAdjustmentDollars?: number;
  enabled: boolean;
};

type OptionGroupInput = {
  kind: ProductOptionGroupKind;
  label: string;
  options: OptionInput[];
};

type PriceOptionGroup = {
  options: { priceAdjustment?: number | null; priceAdjustmentDollars?: number; enabled: boolean }[];
};

type VariantInput = {
  ringSize: string;
  stock: number;
  sku: string;
  priceAdjustmentDollars?: number;
};

function normalizeAdjustment(value: number | undefined): number | null {
  return value === undefined || value === 0 ? null : value;
}

function variantData(v: VariantInput) {
  return {
    ringSize: v.ringSize,
    stock: v.stock,
    sku: v.sku,
    priceAdjustment: normalizeAdjustment(v.priceAdjustmentDollars),
  };
}

function minOptionAdjustmentCents(groups: PriceOptionGroup[]): number {
  let total = 0;
  for (const group of groups) {
    const enabled = group.options.filter((option) => option.enabled);
    if (enabled.length === 0) continue;
    const adjustments = enabled.map((option) =>
      typeof option.priceAdjustmentDollars === "number"
        ? option.priceAdjustmentDollars
        : (option.priceAdjustment ?? 0)
    );
    const min = Math.min(...adjustments);
    if (min < 0) total += min;
  }
  return total;
}

function validateVariantPrices(
  basePriceCents: number,
  variants: VariantInput[],
  optionGroups: PriceOptionGroup[] = []
) {
  const optionFloor = minOptionAdjustmentCents(optionGroups);
  for (const v of variants) {
    const total = basePriceCents + (v.priceAdjustmentDollars ?? 0) + optionFloor;
    if (total < 0) {
      throw new ApiError(400, `Price for size ${v.ringSize} cannot be negative`);
    }
  }
}

function optionGroupCreateData(groups: OptionGroupInput[]) {
  return groups.map((group, groupIndex) => ({
    kind: group.kind,
    label: group.label,
    sortOrder: groupIndex + 1,
    options: {
      create: group.options.map((option, optionIndex) => ({
        value: option.value.trim(),
        label: option.label,
        priceAdjustment: option.priceAdjustmentDollars ?? 0,
        enabled: option.enabled,
        sortOrder: optionIndex + 1,
      })),
    },
  }));
}

async function validatePairIds(pairIds: number[], productId?: number) {
  if (productId !== undefined && pairIds.includes(productId)) {
    throw new ApiError(400, "A product cannot be paired with itself");
  }
  if (pairIds.length === 0) return;
  const products = await prisma.product.findMany({
    where: { id: { in: pairIds } },
    select: { id: true, isActive: true },
  });
  if (products.length !== pairIds.length) {
    throw new ApiError(400, "One or more paired products could not be found");
  }
  if (products.some((product) => !product.isActive)) {
    throw new ApiError(400, "Only active rings can be paired");
  }
}

function pairingCreateData(pairIds: number[]) {
  return pairIds.map((pairedProductId, index) => ({
    pairedProduct: { connect: { id: pairedProductId } },
    sortOrder: index + 1,
  }));
}

function mapPrismaError(err: unknown): unknown {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    const target = Array.isArray(err.meta?.target)
      ? (err.meta.target as string[]).join(",")
      : String(err.meta?.target ?? "");
    if (target.includes("slug")) return new ApiError(409, "A product with this slug already exists");
    if (target.includes("sku")) return new ApiError(409, "A SKU is already in use");
    if (target.includes("ringSize")) return new ApiError(409, "A size for this product already exists");
    return new ApiError(409, "A product with these details already exists");
  }
  return err;
}

adminProductsRouter.get("/", async (req, res, next) => {
  try {
    const q = adminProductListQuerySchema.parse(req.query);
    const conditions: Prisma.ProductWhereInput[] = [];
    if (q.search) {
      conditions.push({
        OR: [
          { name: { contains: q.search, mode: "insensitive" } },
          { slug: { contains: q.search, mode: "insensitive" } },
          { variants: { some: { sku: { contains: q.search, mode: "insensitive" } } } },
        ],
      });
    }
    if (q.category) conditions.push({ category: { slug: q.category } });
    if (q.shape) conditions.push({ shape: q.shape });
    if (q.style) conditions.push({ style: q.style });
    if (q.metal) conditions.push({ metal: q.metal });
    if (q.stone) conditions.push({ stone: q.stone });
    if (q.status === "active") conditions.push({ isActive: true });
    if (q.status === "inactive") conditions.push({ isActive: false });
    if (q.status === "demo") conditions.push({ name: { startsWith: "DEMO" } });
    const where: Prisma.ProductWhereInput = conditions.length ? { AND: conditions } : {};

    const skip = (q.page - 1) * q.limit;
    const [total, items] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: q.limit,
        select: adminProductSelect,
      }),
    ]);

    res.json({
      items,
      total,
      page: q.page,
      totalPages: Math.max(1, Math.ceil(total / q.limit)),
    });
  } catch (err) {
    next(err);
  }
});

adminProductsRouter.get("/pairing-options", async (req, res, next) => {
  try {
    const q = adminPairingOptionsQuerySchema.parse(req.query);
    const items = await prisma.product.findMany({
      where: { isActive: true, ...(q.excludeId !== undefined ? { id: { not: q.excludeId } } : {}) },
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true, metal: true, style: true },
    });
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

adminProductsRouter.get("/:id", async (req, res, next) => {
  try {
    const { id } = adminProductParamsSchema.parse(req.params);
    const product = await prisma.product.findUnique({ where: { id }, select: adminProductSelect });
    if (!product) throw new ApiError(404, "Product not found");
    res.json({ product });
  } catch (err) {
    next(err);
  }
});

adminProductsRouter.post("/", requireCsrf, async (req, res, next) => {
  try {
    const input = createProductSchema.parse(req.body);
    await ensureCategories();
    const category = await prisma.category.findUnique({
      where: { slug: input.categorySlug },
      select: { id: true },
    });
    if (!category) throw new ApiError(400, `${input.categorySlug} category not found`);

    validateVariantPrices(input.basePriceDollars, input.variants, input.optionGroups);
    await validatePairIds(input.pairIds);

    const compareAtPrice = input.compareAtPriceDollars ?? null;
    if (compareAtPrice !== null && compareAtPrice <= input.basePriceDollars) {
      throw new ApiError(400, "Compare-at price must be higher than the base price");
    }

    const product = await prisma.product.create({
      data: {
        name: input.name,
        slug: input.slug,
        description: input.description,
        basePrice: input.basePriceDollars,
        metal: input.metal,
        purity: input.purity,
        stone: input.stone,
        shape: input.shape ?? null,
        style: input.style,
        weightGrams: input.weightGrams ?? null,
        sideStones: input.sideStones ?? null,
        bandWidthMm: input.bandWidthMm ?? null,
        settingHeightMm: input.settingHeightMm ?? null,
        hsCode: input.hsCode,
        onHandImageUrl: input.onHandImageUrl ?? null,
        videoUrl: input.videoUrl ?? null,
        detailBoxes: input.detailBoxes,
        isSetting: input.isSetting,
        settingShapes: input.settingShapes,
        badge: input.badge ?? null,
        compareAtPrice,
        isFeatured: input.isFeatured,
        isActive: input.isActive,
        madeToOrder: input.madeToOrder,
        dispatchDays: input.dispatchDays,
        categoryId: category.id,
        ...(input.images.length > 0
          ? {
              images: {
                create: input.images.map((img, index) => ({
                  url: img.url,
                  altText: img.altText,
                  metal: img.metal ?? null,
                  sortOrder: index + 1,
                })),
              },
            }
          : {}),
        variants: {
          create: input.variants.map((v) => variantData(v)),
        },
        ...(input.optionGroups.length > 0
          ? { optionGroups: { create: optionGroupCreateData(input.optionGroups) } }
          : {}),
        ...(input.pairIds.length > 0 ? { pairings: { create: pairingCreateData(input.pairIds) } } : {}),
      },
      select: adminProductSelect,
    });

    res.status(201).json({ product });
  } catch (err) {
    next(mapPrismaError(err));
  }
});

adminProductsRouter.patch("/:id", requireCsrf, async (req, res, next) => {
  try {
    const { id } = adminProductParamsSchema.parse(req.params);
    const input = updateProductSchema.parse(req.body);

    const existing = await prisma.product.findUnique({
      where: { id },
      select: {
        id: true,
        basePrice: true,
        compareAtPrice: true,
        style: true,
        isSetting: true,
        category: { select: { slug: true } },
        orderItems: { take: 1, select: { id: true } },
        variants: { select: { ringSize: true, priceAdjustment: true } },
        optionGroups: {
          select: {
            kind: true,
            label: true,
            options: { select: { priceAdjustment: true, enabled: true } },
          },
        },
      },
    });
    if (!existing) throw new ApiError(404, "Product not found");

    const nextCategorySlug = input.categorySlug ?? getCategoryRules(existing.category.slug)?.slug ?? "rings";
    let updateCategoryId: number | undefined;
    if (input.categorySlug && input.categorySlug !== existing.category.slug) {
      if (existing.orderItems.length > 0) {
        throw new ApiError(409, "A product that appears in an order cannot change category");
      }
      await ensureCategories();
      const nextCategory = await prisma.category.findUnique({
        where: { slug: input.categorySlug },
        select: { id: true },
      });
      if (!nextCategory) throw new ApiError(400, `${input.categorySlug} category not found`);
      updateCategoryId = nextCategory.id;
    }

    const categoryIssues = validateCategoryProduct({
      categorySlug: nextCategorySlug,
      style: input.style ?? existing.style,
      isSetting: input.isSetting ?? existing.isSetting,
      variants: input.variants ?? existing.variants.map((v) => ({ ringSize: v.ringSize })),
    });
    if (categoryIssues.length > 0) {
      throw new ApiError(400, categoryIssues[0].message, { field: categoryIssues[0].path.join(".") });
    }

    const basePrice = input.basePriceDollars ?? existing.basePrice;
    const priceGroups = input.optionGroups ?? existing.optionGroups;
    if (input.variants || input.basePriceDollars !== undefined || input.optionGroups !== undefined) {
      const priceVariants: VariantInput[] =
        input.variants ??
        existing.variants.map((v) => ({
          ringSize: v.ringSize,
          stock: 0,
          sku: v.ringSize,
          priceAdjustmentDollars: v.priceAdjustment ?? undefined,
        }));
      validateVariantPrices(basePrice, priceVariants, priceGroups);
    }

    const compareAtPrice =
      input.compareAtPriceDollars !== undefined ? input.compareAtPriceDollars : existing.compareAtPrice;
    if (compareAtPrice !== null && compareAtPrice <= basePrice) {
      throw new ApiError(400, "Compare-at price must be higher than the base price");
    }

    if (input.pairIds !== undefined) {
      await validatePairIds(input.pairIds, id);
    }

    const updateData: Prisma.ProductUpdateInput = {};
    if (updateCategoryId !== undefined) updateData.category = { connect: { id: updateCategoryId } };
    if (input.name !== undefined) updateData.name = input.name;
    if (input.slug !== undefined) updateData.slug = input.slug;
    if (input.description !== undefined) updateData.description = input.description;
    if (input.basePriceDollars !== undefined) updateData.basePrice = input.basePriceDollars;
    if (input.metal !== undefined) updateData.metal = input.metal;
    if (input.purity !== undefined) updateData.purity = input.purity;
    if (input.stone !== undefined) updateData.stone = input.stone;
    if (input.shape !== undefined) updateData.shape = input.shape;
    if (input.style !== undefined) updateData.style = input.style;
    if (input.weightGrams !== undefined) updateData.weightGrams = input.weightGrams;
    if (input.sideStones !== undefined) updateData.sideStones = input.sideStones;
    if (input.bandWidthMm !== undefined) updateData.bandWidthMm = input.bandWidthMm;
    if (input.settingHeightMm !== undefined) updateData.settingHeightMm = input.settingHeightMm;
    if (input.hsCode !== undefined) updateData.hsCode = input.hsCode;
    if (input.onHandImageUrl !== undefined) updateData.onHandImageUrl = input.onHandImageUrl;
    if (input.videoUrl !== undefined) updateData.videoUrl = input.videoUrl;
    if (input.detailBoxes !== undefined) updateData.detailBoxes = input.detailBoxes;
    if (input.isSetting !== undefined) updateData.isSetting = input.isSetting;
    if (input.settingShapes !== undefined) updateData.settingShapes = input.settingShapes;
    if (input.badge !== undefined) updateData.badge = input.badge;
    if (input.compareAtPriceDollars !== undefined) updateData.compareAtPrice = input.compareAtPriceDollars;
    if (input.isFeatured !== undefined) updateData.isFeatured = input.isFeatured;
    if (input.isActive !== undefined) updateData.isActive = input.isActive;
    if (input.madeToOrder !== undefined) updateData.madeToOrder = input.madeToOrder;
    if (input.dispatchDays !== undefined) updateData.dispatchDays = input.dispatchDays;

    const product = await prisma.$transaction(async (tx) => {
      await tx.product.update({ where: { id }, data: updateData });

      if (input.images) {
        await tx.productImage.deleteMany({ where: { productId: id } });
        if (input.images.length > 0) {
          await tx.productImage.createMany({
            data: input.images.map((img, index) => ({
              productId: id,
              url: img.url,
              altText: img.altText,
              metal: img.metal ?? null,
              sortOrder: index + 1,
            })),
          });
        }
      }

      if (input.optionGroups) {
        await tx.productOptionGroup.deleteMany({ where: { productId: id } });
        for (const group of optionGroupCreateData(input.optionGroups)) {
          await tx.productOptionGroup.create({
            data: { productId: id, ...group },
          });
        }
      }

      if (input.pairIds) {
        await tx.productPairing.deleteMany({ where: { productId: id } });
        if (input.pairIds.length > 0) {
          await tx.productPairing.createMany({
            data: input.pairIds.map((pairedProductId, index) => ({
              productId: id,
              pairedProductId,
              sortOrder: index + 1,
            })),
          });
        }
      }

      if (input.variants) {
        for (const v of input.variants) {
          const data = variantData(v);
          if (v.id !== undefined) {
            const belongs = await tx.productVariant.findFirst({
              where: { id: v.id, productId: id },
              select: { id: true },
            });
            if (!belongs) throw new ApiError(400, "Variant does not belong to this product");
            await tx.productVariant.update({ where: { id: v.id }, data });
          } else {
            await tx.productVariant.upsert({
              where: { productId_ringSize: { productId: id, ringSize: v.ringSize } },
              update: {
                stock: v.stock,
                sku: v.sku,
                priceAdjustment: normalizeAdjustment(v.priceAdjustmentDollars),
              },
              create: { productId: id, ...data },
            });
          }
        }
      }

      return tx.product.findUniqueOrThrow({ where: { id }, select: adminProductSelect });
    });

    res.json({ product });
  } catch (err) {
    next(mapPrismaError(err));
  }
});

adminProductsRouter.post("/bulk", requireCsrf, async (req, res, next) => {
  try {
    const { action, ids } = adminBulkProductsSchema.parse(req.body);
    const result = await prisma.product.updateMany({
      where: { id: { in: ids } },
      data: { isActive: action === "activate" },
    });
    res.json({ updated: result.count });
  } catch (err) {
    next(mapPrismaError(err));
  }
});

adminProductsRouter.post("/:id/deactivate", requireCsrf, async (req, res, next) => {
  try {
    const { id } = adminProductParamsSchema.parse(req.params);
    const existing = await prisma.product.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new ApiError(404, "Product not found");

    const product = await prisma.product.update({
      where: { id },
      data: { isActive: false },
      select: adminProductSelect,
    });
    res.json({ product });
  } catch (err) {
    next(mapPrismaError(err));
  }
});
