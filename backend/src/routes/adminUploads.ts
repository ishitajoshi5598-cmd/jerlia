import { Router } from "express";
import multer from "multer";
import { randomBytes } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { requireCsrf } from "../lib/adminAuth";
import { ApiError } from "../middleware/errorHandler";
import { detectImageType, extensionFor, mimeTypeFor } from "../lib/imageType";
import { getUploadDir } from "../lib/uploads";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
});

export const adminUploadsRouter = Router();

adminUploadsRouter.post("/", requireCsrf, upload.single("image"), async (req, res, next) => {
  try {
    const file = req.file;
    if (!file) throw new ApiError(400, "An image file is required");

    const type = detectImageType(file.buffer);
    if (!type) {
      throw new ApiError(400, "Only JPG, PNG and WebP images are allowed");
    }

    const uploadDir = getUploadDir();
    await fs.mkdir(uploadDir, { recursive: true });

    const filename = `${Date.now().toString(36)}-${randomBytes(16).toString("hex")}.${extensionFor(type)}`;
    await fs.writeFile(path.join(uploadDir, filename), file.buffer, { flag: "wx" });

    res.status(201).json({
      url: `/uploads/${filename}`,
      filename,
      mimeType: mimeTypeFor(type),
    });
  } catch (err) {
    next(err);
  }
});
