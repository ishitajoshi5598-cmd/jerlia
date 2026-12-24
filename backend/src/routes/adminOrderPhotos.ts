import { Router } from "express";
import multer from "multer";
import { getAdmin, requireCsrf } from "../lib/adminAuth";
import { adminActionRateLimiter } from "../lib/adminActionRateLimit";
import {
  MAX_PHOTO_BYTES,
  addOrderPhoto,
  readOrderPhoto,
  removeOrderPhoto,
} from "../lib/orderPhotos";
import { ApiError } from "../middleware/errorHandler";
import {
  adminOrderParamsSchema,
  adminOrderPhotoBodySchema,
  adminOrderPhotoParamsSchema,
} from "./adminSchemas";

/** Mounted on /api/admin/orders, behind the admin check. */
export const adminOrderPhotosRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 1, fieldSize: 2000 },
});

adminOrderPhotosRouter.post(
  "/:orderNumber/photos",
  requireCsrf,
  adminActionRateLimiter,
  upload.single("photo"),
  async (req, res, next) => {
    try {
      const { orderNumber } = adminOrderParamsSchema.parse(req.params);
      const { caption } = adminOrderPhotoBodySchema.parse(req.body);
      const admin = getAdmin(req);
      if (!admin) throw new ApiError(401, "Authentication required");
      if (!req.file) throw new ApiError(400, "Choose a photo first");
      const photo = await addOrderPhoto({
        orderNumber,
        source: req.file.buffer,
        caption: caption ?? null,
        adminId: admin.id,
      });
      res.status(201).json({ photo });
    } catch (err) {
      next(err);
    }
  }
);

adminOrderPhotosRouter.get("/:orderNumber/photos/:photoId", async (req, res, next) => {
  try {
    const { orderNumber, photoId } = adminOrderPhotoParamsSchema.parse(req.params);
    const data = await readOrderPhoto(photoId, { orderNumber });
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.type("image/jpeg").send(data);
  } catch (err) {
    next(err);
  }
});

adminOrderPhotosRouter.delete(
  "/:orderNumber/photos/:photoId",
  requireCsrf,
  adminActionRateLimiter,
  async (req, res, next) => {
    try {
      const { orderNumber, photoId } = adminOrderPhotoParamsSchema.parse(req.params);
      const admin = getAdmin(req);
      if (!admin) throw new ApiError(401, "Authentication required");
      await removeOrderPhoto({ orderNumber, photoId, adminId: admin.id });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  }
);
