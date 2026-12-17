import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireCsrf } from "../lib/adminAuth";
import { ApiError } from "../middleware/errorHandler";
import {
  createReviewSchema,
  reviewIdParamsSchema,
  updateReviewSchema,
} from "./homeSchemas";

export const adminReviewsRouter = Router();

adminReviewsRouter.get("/", async (_req, res, next) => {
  try {
    const reviews = await prisma.review.findMany({ orderBy: { createdAt: "desc" } });
    res.json({ reviews });
  } catch (err) {
    next(err);
  }
});

adminReviewsRouter.post("/", requireCsrf, async (req, res, next) => {
  try {
    const input = createReviewSchema.parse(req.body);
    const review = await prisma.review.create({
      data: {
        name: input.name,
        city: input.city ?? null,
        rating: input.rating,
        text: input.text,
        approved: input.approved ?? false,
      },
    });
    res.status(201).json({ review });
  } catch (err) {
    next(err);
  }
});

adminReviewsRouter.patch("/:id", requireCsrf, async (req, res, next) => {
  try {
    const { id } = reviewIdParamsSchema.parse(req.params);
    const input = updateReviewSchema.parse(req.body);
    const existing = await prisma.review.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new ApiError(404, "Review not found");

    const review = await prisma.review.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.city !== undefined ? { city: input.city } : {}),
        ...(input.rating !== undefined ? { rating: input.rating } : {}),
        ...(input.text !== undefined ? { text: input.text } : {}),
        ...(input.approved !== undefined ? { approved: input.approved } : {}),
      },
    });
    res.json({ review });
  } catch (err) {
    next(err);
  }
});

adminReviewsRouter.delete("/:id", requireCsrf, async (req, res, next) => {
  try {
    const { id } = reviewIdParamsSchema.parse(req.params);
    const existing = await prisma.review.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new ApiError(404, "Review not found");
    await prisma.review.delete({ where: { id } });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
