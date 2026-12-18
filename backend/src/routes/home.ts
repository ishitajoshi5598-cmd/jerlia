import { Router } from "express";
import { prisma } from "../lib/prisma";
import { getHomeSettings, serializeHomeSettings } from "../lib/homeSettings";
import { resolveBudgetTiles, resolveBuilderShapes } from "../lib/homeSections";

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
        where: { isActive: true },
        select: { basePrice: true, shape: true },
      }),
    ]);
    const budgetTiles = resolveBudgetTiles(
      serializeHomeSettings(settings).budgetTiles,
      activeCatalog.map((product) => product.basePrice)
    );
    const builderShapes = resolveBuilderShapes(activeCatalog.map((product) => product.shape));
    res.json({
      settings: serializeHomeSettings(settings),
      reviews,
      budgetTiles,
      builderShapes,
    });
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
