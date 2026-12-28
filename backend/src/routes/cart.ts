import { Router } from "express";
import type { Shape } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { getStoreSettings } from "../lib/storeSettings";
import { resolvePricedLine } from "../lib/orderLines";
import { loadStonePrices } from "../lib/stonePrices";
import { lineSize } from "../lib/sizeToConfirm";
import { rulesForSizeType } from "../lib/categories";
import { cartQuoteQuerySchema, cartQuoteRequestSchema } from "./orderSchemas";

export const cartRouter = Router();

type LegacyVariant = {
  id: number;
  ringSize: string;
  stock: number;
  priceAdjustment: number | null;
  product: {
    id: number;
    name: string;
    slug: string;
    basePrice: number;
    isActive: boolean;
    isSetting: boolean;
    shape: Shape | null;
    settingShapes: Shape[];
    category: { slug: string; sizeType: "RING" | "CHAIN_LENGTH" | "NONE" };
    images: { url: string; altText: string }[];
    optionGroups: {
      kind: "METAL_COLOUR" | "PURITY" | "CARAT";
      label: string;
      options: { value: string; label: string; priceAdjustment: number; enabled: boolean }[];
    }[];
  };
};

function variantInclude() {
  return {
    product: {
      select: {
        id: true,
        name: true,
        slug: true,
        basePrice: true,
        isActive: true,
        isSetting: true,
        shape: true,
        settingShapes: true,
        category: { select: { slug: true, sizeType: true } },
        images: {
          select: { url: true, altText: true },
          orderBy: { sortOrder: "asc" as const },
          take: 1,
        },
        optionGroups: {
          select: {
            kind: true,
            label: true,
            options: {
              select: { value: true, label: true, priceAdjustment: true, enabled: true },
              orderBy: { sortOrder: "asc" as const },
            },
          },
          orderBy: { sortOrder: "asc" as const },
        },
      },
    },
  } as const;
}

function baseQuoteFields(v: LegacyVariant) {
  const { sizeLabel } = rulesForSizeType(v.product.category.sizeType);
  return {
    variantId: v.id,
    ringSize: v.ringSize,
    sizeType: v.product.category.sizeType,
    sizeLabel,
    categorySlug: v.product.category.slug,
    stock: v.stock,
    product: {
      id: v.product.id,
      name: v.product.name,
      slug: v.product.slug,
    },
    image: v.product.images[0]
      ? { url: v.product.images[0].url, altText: v.product.images[0].altText }
      : null,
    currency: "USD" as const,
  };
}

function requestedOptionSnapshots(options: { kind: "METAL_COLOUR" | "PURITY" | "CARAT"; value: string }[]) {
  return options.map((option) => ({
    kind: option.kind,
    groupLabel: null,
    value: option.value,
    label: option.value,
    priceAdjustmentCents: 0,
  }));
}

// Legacy quote lookup for plain variant IDs (no options/engraving).
cartRouter.get("/quote", async (req, res, next) => {
  try {
    const { ids } = cartQuoteQuerySchema.parse(req.query);

    const variants = await prisma.productVariant.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        ringSize: true,
        stock: true,
        priceAdjustment: true,
        ...variantInclude(),
      },
    });

    const items = (variants as LegacyVariant[]).map((v) => {
      const available = v.product.isActive && v.stock > 0;
      return {
        ...baseQuoteFields(v),
        selectedOptions: [],
        engravingText: null,
        optionAdjustmentCents: 0,
        engravingPriceCents: 0,
        available,
        reason: !v.product.isActive ? "unavailable" : v.stock <= 0 ? "out_of_stock" : null,
        // Current server-computed unit price in cents (base + adjustment).
        unitPriceCents: v.product.basePrice + (v.priceAdjustment ?? 0),
      };
    });

    // Preserve nothing sensitive; just return the items. Missing IDs are omitted.
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

// Full cart quote: one entry per requested line, preserving request order and
// validating selected options and engraving against the product configuration.
cartRouter.post("/quote", async (req, res, next) => {
  try {
    const { items: requested } = cartQuoteRequestSchema.parse(req.body);
    const variantIds = Array.from(new Set(requested.map((item) => item.variantId)));

    const [variants, settings, stonePrices] = await Promise.all([
      prisma.productVariant.findMany({
        where: { id: { in: variantIds } },
        select: {
          id: true,
          ringSize: true,
          stock: true,
          priceAdjustment: true,
          ...variantInclude(),
        },
      }),
      getStoreSettings(),
      loadStonePrices(),
    ]);

    const byId = new Map((variants as LegacyVariant[]).map((v) => [v.id, v]));

    const items = requested.map((requestedItem) => {
      const v = byId.get(requestedItem.variantId);
      if (!v) {
        return {
          variantId: requestedItem.variantId,
          ringSize: null,
          stock: 0,
          available: false,
          reason: "unavailable" as const,
          product: null,
          image: null,
          selectedOptions: requestedOptionSnapshots(requestedItem.selectedOptions),
          engravingText: requestedItem.engravingText ?? null,
          optionAdjustmentCents: 0,
          engravingPriceCents: 0,
          unitPriceCents: 0,
          currency: "USD" as const,
        };
      }

      if (requestedItem.sizeToConfirm && v.product.category.sizeType !== "RING") {
        return {
          ...baseQuoteFields(v),
          available: false,
          reason: "invalid_options" as const,
          reasonMessage: "Size confirmation is only available for rings",
          selectedOptions: requestedOptionSnapshots(requestedItem.selectedOptions),
          engravingText: requestedItem.engravingText ?? null,
          optionAdjustmentCents: 0,
          engravingPriceCents: 0,
          unitPriceCents: v.product.basePrice + (v.priceAdjustment ?? 0),
        };
      }

      if (requestedItem.engravingText && v.product.category.sizeType !== "RING") {
        return {
          ...baseQuoteFields(v),
          available: false,
          reason: "invalid_engraving" as const,
          reasonMessage: "Engraving is only available for rings",
          selectedOptions: requestedOptionSnapshots(requestedItem.selectedOptions),
          engravingText: requestedItem.engravingText ?? null,
          optionAdjustmentCents: 0,
          engravingPriceCents: 0,
          unitPriceCents: v.product.basePrice + (v.priceAdjustment ?? 0),
        };
      }

      const size = lineSize(v, requestedItem.sizeToConfirm);
      const fields = { ...baseQuoteFields(v), ringSize: size.ringSize };

      if (!v.product.isActive) {
        return {
          ...fields,
          selectedOptions: requestedOptionSnapshots(requestedItem.selectedOptions),
          engravingText: requestedItem.engravingText ?? null,
          optionAdjustmentCents: 0,
          engravingPriceCents: 0,
          available: false,
          reason: "unavailable" as const,
          unitPriceCents: v.product.basePrice + size.adjustmentCents,
        };
      }

      const priced = resolvePricedLine({
        basePriceCents: v.product.basePrice,
        variantAdjustmentCents: size.adjustmentCents,
        optionGroups: v.product.optionGroups,
        selectedOptions: requestedItem.selectedOptions,
        engravingText: requestedItem.engravingText,
        engravingPriceCents: settings.engravingPriceCents,
        setting: v.product,
        stone: requestedItem.stone,
        stonePrices,
      });

      if (!priced.ok) {
        return {
          ...fields,
          selectedOptions: requestedOptionSnapshots(requestedItem.selectedOptions),
          engravingText: requestedItem.engravingText ?? null,
          optionAdjustmentCents: 0,
          engravingPriceCents: 0,
          available: false,
          reason: priced.field === "engraving" ? ("invalid_engraving" as const) : ("invalid_options" as const),
          reasonMessage: priced.message,
          unitPriceCents: v.product.basePrice + (v.priceAdjustment ?? 0),
        };
      }

      const outOfStock = v.stock <= 0;
      return {
        ...fields,
        selectedOptions: priced.line.snapshots,
        engravingText: priced.line.engravingText,
        optionAdjustmentCents: priced.line.optionAdjustmentCents,
        engravingPriceCents: priced.line.engravingPriceCents,
        available: !outOfStock,
        reason: outOfStock ? ("out_of_stock" as const) : null,
        unitPriceCents: priced.line.unitPriceCents,
      };
    });

    res.json({ items });
  } catch (err) {
    next(err);
  }
});
