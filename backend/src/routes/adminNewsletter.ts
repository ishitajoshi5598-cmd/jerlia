import { Router } from "express";
import { prisma } from "../lib/prisma";

export const adminNewsletterRouter = Router();

const subscriberSelect = {
  id: true,
  email: true,
  consentText: true,
  createdAt: true,
} as const;

adminNewsletterRouter.get("/", async (_req, res, next) => {
  try {
    const subscribers = await prisma.newsletterSubscriber.findMany({
      orderBy: { createdAt: "desc" },
      select: subscriberSelect,
    });
    res.json({ subscribers, total: subscribers.length });
  } catch (err) {
    next(err);
  }
});

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

adminNewsletterRouter.get("/export", async (_req, res, next) => {
  try {
    const subscribers = await prisma.newsletterSubscriber.findMany({
      orderBy: { createdAt: "asc" },
      select: subscriberSelect,
    });

    const lines = [
      ["email", "createdAt", "consentText"].map(csvCell).join(","),
      ...subscribers.map((subscriber) =>
        [
          csvCell(subscriber.email),
          csvCell(subscriber.createdAt.toISOString()),
          csvCell(subscriber.consentText),
        ].join(",")
      ),
    ];

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="jerlia-newsletter-subscribers.csv"'
    );
    res.setHeader("Cache-Control", "no-store");
    res.send(`${lines.join("\r\n")}\r\n`);
  } catch (err) {
    next(err);
  }
});
