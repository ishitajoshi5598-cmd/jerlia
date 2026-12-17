import { Router } from "express";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { NEWSLETTER_CONSENT_TEXT } from "../lib/newsletter";
import { newsletterRateLimiter } from "../lib/newsletterRateLimit";
import { newsletterSignupSchema } from "./homeSchemas";

export const newsletterRouter = Router();

newsletterRouter.post("/", newsletterRateLimiter, async (req, res, next) => {
  try {
    const input = newsletterSignupSchema.parse(req.body);
    const email = input.email;

    // Double-submit and concurrent-request safe: the unique email constraint is
    // the source of truth, and a duplicate signup is treated as success.
    try {
      await prisma.newsletterSubscriber.create({
        data: { email, consentText: NEWSLETTER_CONSENT_TEXT },
      });
    } catch (err) {
      const duplicate =
        err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
      if (!duplicate) throw err;
    }

    res.json({ subscribed: true });
  } catch (err) {
    next(err);
  }
});
