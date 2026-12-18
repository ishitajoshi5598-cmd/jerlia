import { Router } from "express";
import { requireCsrf } from "../lib/adminAuth";
import { getStoreSettings, serializeStoreSettings, updateStoreSettings } from "../lib/storeSettings";
import { updateStoreSettingsSchema } from "./adminSchemas";

export const adminSettingsRouter = Router();

adminSettingsRouter.get("/", async (_req, res, next) => {
  try {
    const settings = await getStoreSettings();
    res.json({ settings: serializeStoreSettings(settings) });
  } catch (err) {
    next(err);
  }
});

adminSettingsRouter.patch("/", requireCsrf, async (req, res, next) => {
  try {
    const input = updateStoreSettingsSchema.parse(req.body);
    const settings = await updateStoreSettings({
      shippingFeeCents: input.shippingFeeDollars,
      importDutyRateBps: input.importDutyPercent,
      sellerLegalName: input.sellerLegalName,
      sellerAddress: input.sellerAddress,
      sellerGstin: input.sellerGstin,
      sellerIec: input.sellerIec,
      sellerLutReference: input.sellerLutReference,
      sellerCountryOfOrigin: input.sellerCountryOfOrigin,
      engravingPriceCents: input.engravingPriceDollars,
      trustItems: input.trustItems,
      returnsLineText: input.returnsLineText,
      ringPageSections: input.ringPageSections,
    });
    res.json({ settings: serializeStoreSettings(settings) });
  } catch (err) {
    next(err);
  }
});
