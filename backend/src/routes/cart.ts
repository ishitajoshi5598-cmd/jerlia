import { Router } from "express";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";
import { cartQuoteQuerySchema } from "./orderSchemas";

export const cartRouter = Router();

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
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
            basePrice: true,
            isActive: true,
            images: {
              select: { url: true, altText: true },
              orderBy: { sortOrder: "asc" },
              take: 1,
            },
          },
        },
      },
    });

    const items = variants.map((v) => {
      const available = v.product.isActive && v.stock > 0;
      return {
        variantId: v.id,
        ringSize: v.ringSize,
        stock: v.stock,
        available,
        reason: !v.product.isActive ? "unavailable" : v.stock <= 0 ? "out_of_stock" : null,
        product: {
          id: v.product.id,
          name: v.product.name,
          slug: v.product.slug,
        },
        image: v.product.images[0]
          ? { url: v.product.images[0].url, altText: v.product.images[0].altText }
          : null,
        // Current server-computed unit price in cents (base + adjustment).
        unitPriceCents: v.product.basePrice + (v.priceAdjustment ?? 0),
        currency: "USD",
      };
    });

    // Preserve nothing sensitive; just return the items. Missing IDs are omitted.
    res.json({ items });
  } catch (err) {
    next(err);
  }
});
