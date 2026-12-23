import path from "path";
import { promises as fs } from "fs";
import sharp from "sharp";

/** Widths generated for every uploaded image (WebP + JPEG fallback). */
export const VARIANT_WIDTHS = [400, 800, 1200, 1600] as const;

const IMAGE_EXTENSIONS = /\.(jpe?g|png|webp)$/i;
const VARIANT_SUFFIX = /-\d+w\.(webp|jpe?g)$/i;

export function isOriginalImage(filename: string): boolean {
  return IMAGE_EXTENSIONS.test(filename) && !VARIANT_SUFFIX.test(filename);
}

export function variantFilename(original: string, width: number, format: "webp" | "jpg"): string {
  const base = original.replace(/\.[^.]+$/, "");
  return `${base}-${width}w.${format}`;
}

/**
 * Writes WebP and JPEG variants at each width for one image, keeping the
 * original untouched. Every width is written (never enlarged beyond the
 * source), so a srcset can always reference all of them. Existing variants
 * are skipped, so it is safe to re-run.
 */
export async function generateImageVariants(
  uploadDir: string,
  filename: string,
  source: Buffer
): Promise<string[]> {
  if (!isOriginalImage(filename)) return [];
  const created: string[] = [];

  for (const width of VARIANT_WIDTHS) {
    for (const format of ["webp", "jpg"] as const) {
      const name = variantFilename(filename, width, format);
      const destination = path.join(uploadDir, name);
      try {
        await fs.access(destination);
        continue;
      } catch {
        // Not generated yet.
      }
      const pipeline = sharp(source, { failOn: "none" })
        .rotate()
        .resize({ width, withoutEnlargement: true });
      const buffer =
        format === "webp"
          ? await pipeline.webp({ quality: 78 }).toBuffer()
          : await pipeline.jpeg({ quality: 82, mozjpeg: true }).toBuffer();
      await fs.writeFile(destination, buffer, { flag: "wx" });
      created.push(name);
    }
  }
  return created;
}

export type VariantBackfillResult = {
  images: number;
  created: number;
  alreadyComplete: number;
};

/**
 * One-time development backfill: creates the variants for every original
 * image already in the uploads directory. Idempotent (existing variants are
 * skipped). Refuses to run in production.
 */
export async function backfillImageVariants(uploadDir: string): Promise<VariantBackfillResult> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to generate image variants in production.");
  }

  const entries = await fs.readdir(uploadDir);
  const result: VariantBackfillResult = { images: 0, created: 0, alreadyComplete: 0 };

  for (const entry of entries) {
    if (!isOriginalImage(entry)) continue;
    const filePath = path.join(uploadDir, entry);
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) continue;
    const source = await fs.readFile(filePath);
    const made = await generateImageVariants(uploadDir, entry, source);
    result.images += 1;
    result.created += made.length;
    if (made.length === 0) result.alreadyComplete += 1;
  }

  return result;
}
