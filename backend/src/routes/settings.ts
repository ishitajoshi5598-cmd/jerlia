import { Router } from "express";
import { getStoreSettings, serializePublicStoreSettings } from "../lib/storeSettings";
import { isOnlinePaymentAvailable, getPaymentProviderName } from "../lib/paymentProvider";
import { STOCK_RESERVATION_MINUTES } from "../lib/stockReservations";
import { isSiteIndexable } from "../lib/siteIndexable";

export const settingsRouter = Router();

// Public checkout configuration: never exposes secrets or seller tax details,
// only whether online payment is available and the configured shipping/duty rates.
settingsRouter.get("/", async (_req, res, next) => {
  try {
    const settings = await getStoreSettings();
    res.json({
      settings: {
        ...serializePublicStoreSettings(settings),
        onlinePaymentAvailable: isOnlinePaymentAvailable(),
        paymentProvider: getPaymentProviderName(),
        stockReservationMinutes: STOCK_RESERVATION_MINUTES,
        siteIndexable: isSiteIndexable(),
      },
    });
  } catch (err) {
    next(err);
  }
});
