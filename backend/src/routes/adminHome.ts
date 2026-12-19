import { Router } from "express";
import { requireCsrf } from "../lib/adminAuth";
import {
  getHomeSettings,
  serializeHomeSettings,
  updateHomeSettings,
  type HomeSettingsUpdate,
} from "../lib/homeSettings";
import { ApiError } from "../middleware/errorHandler";
import { prisma } from "../lib/prisma";
import { updateHomeSettingsSchema } from "./homeSchemas";

export const adminHomeRouter = Router();

adminHomeRouter.get("/", async (_req, res, next) => {
  try {
    const settings = await getHomeSettings();
    res.json({ settings: serializeHomeSettings(settings) });
  } catch (err) {
    next(err);
  }
});

adminHomeRouter.patch("/", requireCsrf, async (req, res, next) => {
  try {
    const input = updateHomeSettingsSchema.parse(req.body);
    const existing = await getHomeSettings();

    if (typeof input.signatureProductId === "number") {
      const product = await prisma.product.findFirst({
        where: { id: input.signatureProductId, isActive: true },
        select: { id: true },
      });
      if (!product) {
        throw new ApiError(400, "The signature product must be an active ring");
      }
    }
    if (input.productTabs) {
      const pickedIds = Array.from(
        new Set(
          input.productTabs.flatMap((tab) => (tab.source === "PICKS" ? tab.productIds : []))
        )
      );
      if (pickedIds.length > 0) {
        const activeCount = await prisma.product.count({
          where: { id: { in: pickedIds }, isActive: true },
        });
        if (activeCount !== pickedIds.length) {
          throw new ApiError(400, "Hand-picked product tabs must only use active rings");
        }
      }
    }

    const nextVideoUrl =
      input.heroVideoUrl !== undefined ? input.heroVideoUrl : existing.heroVideoUrl;
    const nextPosterUrl =
      input.heroPosterUrl !== undefined ? input.heroPosterUrl : existing.heroPosterUrl;
    if (nextVideoUrl && !nextPosterUrl) {
      throw new ApiError(400, "A poster image is required when a hero video is set");
    }

    const update: HomeSettingsUpdate = {};
    for (const [key, value] of Object.entries(input)) {
      if (value !== undefined) {
        (update as Record<string, unknown>)[key] = value;
      }
    }

    const settings = await updateHomeSettings(update);
    res.json({ settings: serializeHomeSettings(settings) });
  } catch (err) {
    next(err);
  }
});
