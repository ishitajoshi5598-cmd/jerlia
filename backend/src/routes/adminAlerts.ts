import { Router } from "express";
import { prisma } from "../lib/prisma";
import { getPaymentProviderName, isFakePaymentProvider } from "../lib/paymentProvider";

/**
 * Admin launch checks. Returns only whether each setting is present (booleans)
 * and safe counts - never the setting values themselves.
 */
export const adminAlertsRouter = Router();

adminAlertsRouter.get("/", async (_req, res, next) => {
  try {
    const settings = await prisma.storeSettings.findFirst();
    const trackingSecret = process.env.TRACKING_LINK_SECRET ?? "";
    const sellerDetailsComplete = Boolean(
      settings?.sellerLegalName &&
        settings?.sellerAddress &&
        settings?.sellerGstin &&
        settings?.sellerIec &&
        settings?.sellerLutReference
    );
    const [demoProducts, failedEmails] = await Promise.all([
      prisma.product.count({ where: { isActive: true, name: { startsWith: "DEMO" } } }),
      prisma.orderEmail.count({ where: { status: "FAILED" } }),
    ]);

    res.json({
      trackingLinkSecret: { ok: trackingSecret.trim().length >= 32 },
      sellerDetails: { complete: sellerDetailsComplete },
      storeAlertEmail: { set: Boolean(process.env.STORE_ALERT_EMAIL?.trim()) },
      paymentProvider: {
        fake: isFakePaymentProvider(),
        name: getPaymentProviderName(),
      },
      demoProducts: { count: demoProducts },
      failedEmails: { count: failedEmails },
    });
  } catch (err) {
    next(err);
  }
});
