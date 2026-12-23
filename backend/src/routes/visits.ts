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
    const day = istDayValue();
    const visitPath = path.slice(0, 200);
    const hash = visitorHash(req.ip ?? "", userAgent, dayKey);

    // Ignore an identical day + path + hash within 2 seconds (double effects).
    const duplicate = await prisma.storeVisit.findFirst({
      where: {
        day,
        path: visitPath,
        visitorHash: hash,
        createdAt: { gte: new Date(Date.now() - 2000) },
      },
      select: { id: true },
    });
    if (duplicate) {
      res.status(204).end();
      return;
    }

    await prisma.storeVisit.create({
      data: {
        day,
        path: visitPath,
        // Only the daily-rotating hash is stored, never the IP or user agent.
        visitorHash: hash,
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

    // Visits only exist since the counter was deployed, so the counting window
    // starts at the later of the requested start and the first recorded visit.
    const firstVisit = await prisma.storeVisit.findFirst({
      orderBy: { day: "asc" },
      select: { day: true },
    });
    const requestedStart = istDayValue(from);
    const windowFrom = firstVisit && firstVisit.day > requestedStart ? firstVisit.day : requestedStart;

    // Unique visitor per day, summed over the window.
    const visits = await prisma.storeVisit.findMany({
      where: { day: { gte: windowFrom, lte: istDayValue(to) } },
      select: { day: true, visitorHash: true },
      distinct: ["day", "visitorHash"],
    });

    const since = new Date(Date.now() - 5 * 60 * 1000);
    const recent = await prisma.storeVisit.findMany({
      where: { createdAt: { gte: since } },
      select: { visitorHash: true },
      distinct: ["visitorHash"],
    });

    res.json({
      uniqueVisits: visits.length,
      visitorsNow: recent.length,
      windowFrom: windowFrom.toISOString(),
    });
  } catch (err) {
    next(err);
  }
});
