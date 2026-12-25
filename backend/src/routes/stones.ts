import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireCsrf } from "../lib/adminAuth";
import { stonePricesSchema } from "./stoneSchemas";

const readPrices = () =>
  prisma.stonePrice.findMany({
    select: { type: true, carat: true, colour: true, clarity: true, priceCents: true },
    orderBy: { id: "asc" },
  });

export const stonesRouter = Router();

stonesRouter.get("/", async (_req, res, next) => {
  try {
    res.json({ prices: await readPrices() });
  } catch (err) {
    next(err);
  }
});

export const adminStonesRouter = Router();

adminStonesRouter.get("/", async (_req, res, next) => {
  try {
    res.json({ prices: await readPrices() });
  } catch (err) {
    next(err);
  }
});

adminStonesRouter.put("/", requireCsrf, async (req, res, next) => {
  try {
    const { prices } = stonePricesSchema.parse(req.body);
    await prisma.$transaction([
      prisma.stonePrice.deleteMany(),
      prisma.stonePrice.createMany({ data: prices }),
    ]);
    res.json({ prices: await readPrices() });
  } catch (err) {
    next(err);
  }
});
