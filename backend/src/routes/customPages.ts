import { Router } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";
import { requireCsrf } from "../lib/adminAuth";
import {
  createCustomPageSchema,
  customPageIdParamsSchema,
  customPageSlugParamsSchema,
  updateCustomPageSchema,
} from "./customPageSchemas";

const publicSelect = {
  slug: true,
  title: true,
  description: true,
  content: true,
  updatedAt: true,
} satisfies Prisma.CustomPageSelect;

const adminSelect = {
  ...publicSelect,
  id: true,
  isPublished: true,
  showInFooter: true,
} satisfies Prisma.CustomPageSelect;

function mapPageError(err: unknown): unknown {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002")
      return new ApiError(409, "Another page already uses this web address");
    if (err.code === "P2025") return new ApiError(404, "Page not found");
  }
  return err;
}

export const customPagesRouter = Router();

/** Published pages the owner chose to link in the footer. */
customPagesRouter.get("/", async (_req, res, next) => {
  try {
    const pages = await prisma.customPage.findMany({
      where: { isPublished: true, showInFooter: true },
      select: { slug: true, title: true },
      orderBy: { id: "asc" },
    });
    res.json({ pages });
  } catch (err) {
    next(err);
  }
});

customPagesRouter.get("/:slug", async (req, res, next) => {
  try {
    const { slug } = customPageSlugParamsSchema.parse(req.params);
    const page = await prisma.customPage.findFirst({
      where: { slug, isPublished: true },
      select: publicSelect,
    });
    if (!page) throw new ApiError(404, "Page not found");
    res.json({ page });
  } catch (err) {
    next(err);
  }
});

export const adminCustomPagesRouter = Router();

adminCustomPagesRouter.get("/", async (_req, res, next) => {
  try {
    const pages = await prisma.customPage.findMany({ select: adminSelect, orderBy: { id: "asc" } });
    res.json({ pages });
  } catch (err) {
    next(err);
  }
});

adminCustomPagesRouter.get("/:id", async (req, res, next) => {
  try {
    const { id } = customPageIdParamsSchema.parse(req.params);
    const page = await prisma.customPage.findUnique({ where: { id }, select: adminSelect });
    if (!page) throw new ApiError(404, "Page not found");
    res.json({ page });
  } catch (err) {
    next(err);
  }
});

adminCustomPagesRouter.post("/", requireCsrf, async (req, res, next) => {
  try {
    const data = createCustomPageSchema.parse(req.body);
    const page = await prisma.customPage.create({ data, select: adminSelect });
    res.status(201).json({ page });
  } catch (err) {
    next(mapPageError(err));
  }
});

adminCustomPagesRouter.patch("/:id", requireCsrf, async (req, res, next) => {
  try {
    const { id } = customPageIdParamsSchema.parse(req.params);
    const data = updateCustomPageSchema.parse(req.body);
    const page = await prisma.customPage.update({ where: { id }, data, select: adminSelect });
    res.json({ page });
  } catch (err) {
    next(mapPageError(err));
  }
});

adminCustomPagesRouter.delete("/:id", requireCsrf, async (req, res, next) => {
  try {
    const { id } = customPageIdParamsSchema.parse(req.params);
    await prisma.customPage.delete({ where: { id } });
    res.status(204).end();
  } catch (err) {
    next(mapPageError(err));
  }
});
