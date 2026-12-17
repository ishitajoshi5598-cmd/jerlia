import { Router } from "express";
import { prisma } from "../lib/prisma";
import { ApiError } from "../middleware/errorHandler";
import { requireCsrf } from "../lib/adminAuth";
import { serializePolicyPage } from "../lib/policyPages";
import { policySlugParamsSchema, updatePolicySchema } from "./policySchemas";

const policySelect = {
  slug: true,
  title: true,
  description: true,
  content: true,
  updatedAt: true,
} as const;

export const policiesRouter = Router();

policiesRouter.get("/", async (_req, res, next) => {
  try {
    const pages = await prisma.policyPage.findMany({
      select: policySelect,
      orderBy: { id: "asc" },
    });
    res.json({ pages: pages.map(serializePolicyPage) });
  } catch (err) {
    next(err);
  }
});

policiesRouter.get("/:slug", async (req, res, next) => {
  try {
    const { slug } = policySlugParamsSchema.parse(req.params);
    const page = await prisma.policyPage.findUnique({ where: { slug }, select: policySelect });
    if (!page) throw new ApiError(404, "Policy page not found");
    res.json({ page: serializePolicyPage(page) });
  } catch (err) {
    next(err);
  }
});

export const adminPoliciesRouter = Router();

adminPoliciesRouter.get("/", async (_req, res, next) => {
  try {
    const pages = await prisma.policyPage.findMany({
      select: policySelect,
      orderBy: { id: "asc" },
    });
    res.json({ pages: pages.map(serializePolicyPage) });
  } catch (err) {
    next(err);
  }
});

adminPoliciesRouter.get("/:slug", async (req, res, next) => {
  try {
    const { slug } = policySlugParamsSchema.parse(req.params);
    const page = await prisma.policyPage.findUnique({ where: { slug }, select: policySelect });
    if (!page) throw new ApiError(404, "Policy page not found");
    res.json({ page: serializePolicyPage(page) });
  } catch (err) {
    next(err);
  }
});

adminPoliciesRouter.patch("/:slug", requireCsrf, async (req, res, next) => {
  try {
    const { slug } = policySlugParamsSchema.parse(req.params);
    const input = updatePolicySchema.parse(req.body);
    const existing = await prisma.policyPage.findUnique({ where: { slug }, select: { id: true } });
    if (!existing) throw new ApiError(404, "Policy page not found");

    const page = await prisma.policyPage.update({
      where: { slug },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.content !== undefined ? { content: input.content } : {}),
      },
      select: policySelect,
    });
    res.json({ page: serializePolicyPage(page) });
  } catch (err) {
    next(err);
  }
});
