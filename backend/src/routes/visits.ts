import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { visitRateLimiter } from "../lib/visitRateLimit";
import { isBotUserAgent, istDayKey, istDayValue, visitorHash } from "../lib/visitPrivacy";

/** Public, anonymous visit ping from the storefront. */
export const visitRouter = Router();

/** Admin-only aggregates for the dashboard. */
export const adminVisitsRouter = Router();

const visitSchema = z.object({
  path: z.string().trim().min(1).max(300),
});

const summaryQuerySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

visitRouter.post("/", visitRateLimiter, async (req, res, next) => {
  try {
    const parsed = visitSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(204).end();
      return;
    }
    // Path only: query strings and fragments are never stored.
    const path = parsed.data.path.split("?")[0].split("#")[0];
    const userAgent = req.get("user-agent") ?? "";
    if (!path.startsWith("/") || path.startsWith("/admin") || isBotUserAgent(userAgent)) {
      res.status(204).end();
      return;
    }

    const dayKey = istDayKey();
    await prisma.storeVisit.create({
      data: {
        day: istDayValue(),
        path: path.slice(0, 200),
        // Only the daily-rotating hash is stored, never the IP or user agent.
        visitorHash: visitorHash(req.ip ?? "", userAgent, dayKey),
      },
    });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

adminVisitsRouter.get("/", async (req, res, next) => {
  try {
    const q = summaryQuerySchema.parse(req.query);
    const to = q.to ? new Date(q.to) : new Date();
    const from = q.from ? new Date(q.from) : new Date(to.getTime() - 30 * 86400000);

    // Unique visitor per day, summed over the period.
    const visits = await prisma.storeVisit.findMany({
      where: { day: { gte: istDayValue(from), lte: istDayValue(to) } },
      select: { day: true, visitorHash: true },
      distinct: ["day", "visitorHash"],
    });

    const since = new Date(Date.now() - 5 * 60 * 1000);
    const recent = await prisma.storeVisit.findMany({
      where: { createdAt: { gte: since } },
      select: { visitorHash: true },
      distinct: ["visitorHash"],
    });

    res.json({ uniqueVisits: visits.length, visitorsNow: recent.length });
  } catch (err) {
    next(err);
  }
});
