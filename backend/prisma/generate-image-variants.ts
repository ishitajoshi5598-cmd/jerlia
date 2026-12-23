/**
 * One-time development script (NOT a migration).
 *
 * Creates the WebP + JPEG variants (400/800/1200/1600) for every image already
 * in the uploads directory. Idempotent: existing variants are skipped, and the
 * originals are never modified. Refuses to run in production.
 *
 * Usage: docker compose exec -T backend npx tsx prisma/generate-image-variants.ts
 */
import { getUploadDir } from "../src/lib/uploads";
import { backfillImageVariants } from "../src/lib/imageVariants";

async function main() {
  const result = await backfillImageVariants(getUploadDir());
  console.log(
    `Checked ${result.images} images: created ${result.created} variants, ${result.alreadyComplete} already complete.`
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
