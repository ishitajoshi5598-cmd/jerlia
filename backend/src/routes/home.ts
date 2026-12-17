import { Router } from "express";
import { prisma } from "../lib/prisma";
import { getHomeSettings, serializeHomeSettings } from "../lib/homeSettings";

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
    const [settings, reviews] = await Promise.all([
      getHomeSettings(),
      prisma.review.findMany({
        where: { approved: true },
        orderBy: { createdAt: "desc" },
        take: 24,
        select: publicReviewSelect,
      }),
    ]);
    res.json({ settings: serializeHomeSettings(settings), reviews });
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
