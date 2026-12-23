import { Router } from "express";
import multer from "multer";
import { randomBytes } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { requireCsrf } from "../lib/adminAuth";
import { ApiError } from "../middleware/errorHandler";
import { detectImageType, extensionFor, mimeTypeFor } from "../lib/imageType";
import { detectVideoType } from "../lib/videoType";
import { getUploadDir } from "../lib/uploads";
import { generateImageVariants } from "../lib/imageVariants";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_VIDEO_UPLOAD_BYTES = 15 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
});

const videoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_VIDEO_UPLOAD_BYTES, files: 1 },
});

function generatedFilename(extension: string): string {
  return `${Date.now().toString(36)}-${randomBytes(16).toString("hex")}.${extension}`;
}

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

    const filename = generatedFilename(extensionFor(type));
    await fs.writeFile(path.join(uploadDir, filename), file.buffer, { flag: "wx" });
    // Responsive WebP + JPEG variants; the original is kept. A variant failure
    // must not reject an upload that already passed validation.
    try {
      await generateImageVariants(uploadDir, filename, file.buffer);
    } catch (error) {
      console.warn(`Could not generate image variants for ${filename}`, error);
    }

    res.status(201).json({
      url: `/uploads/${filename}`,
      filename,
      mimeType: mimeTypeFor(type),
    });
  } catch (err) {
    next(err);
  }
});

adminUploadsRouter.post(
  "/video",
  requireCsrf,
  videoUpload.single("video"),
  async (req, res, next) => {
    try {
      const file = req.file;
      if (!file) throw new ApiError(400, "A video file is required");

      const type = detectVideoType(file.buffer);
      if (!type) {
        throw new ApiError(400, "Only MP4 videos are allowed");
      }

      const uploadDir = getUploadDir();
      await fs.mkdir(uploadDir, { recursive: true });

      const filename = generatedFilename(type);
      await fs.writeFile(path.join(uploadDir, filename), file.buffer, { flag: "wx" });

      res.status(201).json({
        url: `/uploads/${filename}`,
        filename,
        mimeType: "video/mp4",
      });
    } catch (err) {
      next(err);
    }
  }
);
