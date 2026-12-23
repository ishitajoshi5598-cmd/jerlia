import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import sharp from "sharp";
import {
  VARIANT_WIDTHS,
  backfillImageVariants,
  generateImageVariants,
  isOriginalImage,
  variantFilename,
} from "../lib/imageVariants";

const SOURCE_WIDTH = 1000;

let uploadDir: string;
let source: Buffer;

beforeAll(async () => {
  uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), "jerlia-variants-"));
  source = await sharp({
    create: {
      width: SOURCE_WIDTH,
      height: 800,
      channels: 3,
      background: { r: 120, g: 60, b: 30 },
    },
  })
    .jpeg()
    .toBuffer();
});

afterAll(async () => {
  await fs.rm(uploadDir, { recursive: true, force: true });
});

describe("image variants", () => {
  it("writes WebP and JPEG variants at every width and keeps the original", async () => {
    const original = "ring-original.jpg";
    await fs.writeFile(path.join(uploadDir, original), source);

    const created = await generateImageVariants(uploadDir, original, source);
    expect(created).toHaveLength(VARIANT_WIDTHS.length * 2);

    for (const width of VARIANT_WIDTHS) {
      const expectedWidth = Math.min(width, SOURCE_WIDTH);

      const webpMeta = await sharp(path.join(uploadDir, variantFilename(original, width, "webp"))).metadata();
      expect(webpMeta.format).toBe("webp");
      expect(webpMeta.width).toBe(expectedWidth);

      const jpgMeta = await sharp(path.join(uploadDir, variantFilename(original, width, "jpg"))).metadata();
      expect(jpgMeta.format).toBe("jpeg");
      expect(jpgMeta.width).toBe(expectedWidth);
    }

    // The original file is never modified.
    expect((await fs.readFile(path.join(uploadDir, original))).equals(source)).toBe(true);
  });

  it("is idempotent: a second run creates nothing", async () => {
    const created = await generateImageVariants(uploadDir, "ring-original.jpg", source);
    expect(created).toEqual([]);
  });

  it("only treats originals as images", () => {
    expect(isOriginalImage("ring.jpg")).toBe(true);
    expect(isOriginalImage("ring.png")).toBe(true);
    expect(isOriginalImage("ring-400w.webp")).toBe(false);
    expect(isOriginalImage("ring-1600w.jpg")).toBe(false);
    expect(isOriginalImage("clip.mp4")).toBe(false);
  });

  it("backfills existing uploads once, then reports everything complete", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "jerlia-backfill-"));
    try {
      await fs.writeFile(path.join(dir, "a.jpg"), source);
      await fs.writeFile(path.join(dir, "b.jpg"), source);
      // A variant file must not be treated as an original.
      await fs.writeFile(path.join(dir, "a-400w.webp"), "already-there");

      const first = await backfillImageVariants(dir);
      expect(first.images).toBe(2);
      expect(first.created).toBe(16 - 1);
      expect(first.alreadyComplete).toBe(0);

      const second = await backfillImageVariants(dir);
      expect(second.images).toBe(2);
      expect(second.created).toBe(0);
      expect(second.alreadyComplete).toBe(2);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it("refuses to backfill in production", async () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      await expect(backfillImageVariants(uploadDir)).rejects.toThrow(/production/i);
    } finally {
      if (previous === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previous;
    }
  });
});
