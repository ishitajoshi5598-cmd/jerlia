/**
 * One-time development data script (NOT a migration).
 *
 * Corrects the DEMO rings made by import-raw-rings.ts, which gave every ring
 * the same placeholder facts:
 * - the real style, read from each front photo (raw-ring-styles.json)
 * - what the photo shows beside the centre stone
 * - no weight, because the 3.2 g on every ring was never measured
 * - Simona is sold only in the 3 carat size its photos show, at the same price
 *
 * Usage: docker compose exec -T backend npx tsx prisma/correct-raw-ring-details.ts [--apply]
 */
import { readFileSync } from "fs";
import path from "path";
import { PrismaClient, Style } from "@prisma/client";

const prisma = new PrismaClient();
const PREFIX = "demo-raw-";
const SIDE_STONES: Partial<Record<Style, string>> = {
  HALO: "Small stones around the centre stone",
  THREE_STONE: "One stone on each side of the centre stone",
  SIDE_STONES: "Small stones beside the centre stone or along the band",
};

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to change demo rings in production.");
  }
  const styles = JSON.parse(
    readFileSync(path.join(__dirname, "raw-ring-styles.json"), "utf8")
  ) as Record<Style, string[]>;
  const rings = await prisma.product.findMany({
    where: { slug: { startsWith: PREFIX } },
    select: { slug: true },
  });
  const listed = new Set(Object.values(styles).flat().map((name) => PREFIX + name));
  const missing = rings.filter((ring) => !listed.has(ring.slug));
  if (missing.length > 0 || listed.size !== rings.length) {
    throw new Error(`The style list has ${listed.size} rings and the shop has ${rings.length}.`);
  }
  for (const [style, names] of Object.entries(styles)) console.log(style, names.length);
  if (!process.argv.includes("--apply")) {
    console.log("Dry run. Nothing changed. Add --apply to save.");
    return;
  }

  await prisma.$transaction([
    ...Object.entries(styles).map(([style, names]) =>
      prisma.product.updateMany({
        where: { slug: { in: names.map((name) => PREFIX + name) } },
        data: {
          style: style as Style,
          sideStones: SIDE_STONES[style as Style] ?? null,
          weightGrams: null,
        },
      })
    ),
    prisma.productOption.updateMany({
      where: {
        value: { not: "3ct" },
        group: { kind: "CARAT", product: { slug: `${PREFIX}simona-toi-et-moi` } },
      },
      data: { enabled: false },
    }),
    prisma.productOption.updateMany({
      where: {
        value: "3ct",
        group: { kind: "CARAT", product: { slug: `${PREFIX}simona-toi-et-moi` } },
      },
      data: { priceAdjustment: 0 },
    }),
  ]);
  console.log("Saved.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
