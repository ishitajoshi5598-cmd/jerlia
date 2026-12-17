import { Router } from "express";
import { getStoreSettings, serializeStoreSettings } from "../lib/storeSettings";
import { isOnlinePaymentAvailable } from "../lib/razorpay";
import { STOCK_RESERVATION_MINUTES } from "../lib/stockReservations";

export const settingsRouter = Router();

// Public checkout configuration: never exposes secrets, only whether online
// payment is available and the admin-configured shipping/duty rates.
settingsRouter.get("/", async (_req, res, next) => {
  try {
    const settings = await getStoreSettings();
    res.json({
      settings: {
        ...serializeStoreSettings(settings),
        onlinePaymentAvailable: isOnlinePaymentAvailable(),
        stockReservationMinutes: STOCK_RESERVATION_MINUTES,
      },
    });
  } catch (err) {
    next(err);
  }
});
