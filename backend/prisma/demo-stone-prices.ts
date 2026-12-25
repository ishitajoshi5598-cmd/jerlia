/**
 * Demo only: made-up stone prices, and the demo diamond rings turned into
 * settings, so the three steps can be tried. Never run this on the real shop.
 *
 *   docker compose exec -T backend npx tsx prisma/demo-stone-prices.ts
 */
import { PrismaClient, type Shape, type StoneType } from "@prisma/client";
import { STONE_CARATS, STONE_CLARITIES, STONE_COLOURS } from "../src/lib/centreStones";

const prisma = new PrismaClient();
const PER_CARAT_CENTS: Record<StoneType, number> = {
  LAB_DIAMOND: 45_000,
  NATURAL_DIAMOND: 420_000,
  MOISSANITE: 22_000,
};
const COLOUR_FACTOR = [1.2, 1, 0.85];
const CLARITY_FACTOR = [1.15, 1, 0.85];

const price = (type: StoneType, carat: string, factor: number) =>
  Math.round((PER_CARAT_CENTS[type] * parseFloat(carat) ** 1.3 * factor) / 1000) * 1000;

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Demo data is not for production.");
  if ((await prisma.stonePrice.count()) > 0) {
    console.log("Stone prices already exist, so they were left alone.");
  } else {
    const diamonds = (["LAB_DIAMOND", "NATURAL_DIAMOND"] as const).flatMap((type) =>
      STONE_CARATS.flatMap((carat) =>
        STONE_COLOURS.flatMap((colour, c) =>
          STONE_CLARITIES.map((clarity, q) => ({
            type,
            carat,
            colour,
            clarity,
            priceCents: price(type, carat, COLOUR_FACTOR[c] * CLARITY_FACTOR[q]),
          })),
        ),
      ),
    );
    const moissanite = STONE_CARATS.map((carat) => ({
      type: "MOISSANITE" as const,
      carat,
      priceCents: price("MOISSANITE", carat, 1),
    }));
    await prisma.stonePrice.createMany({ data: [...diamonds, ...moissanite] });
  }

  const rings = await prisma.product.findMany({
    where: {
      slug: { startsWith: "demo-" },
      stone: "DIAMOND",
      style: "SOLITAIRE",
      isSetting: false,
      AND: [{ shape: { not: null } }, { shape: { not: "TOI_ET_MOI" } }],
    },
    select: { id: true, shape: true },
  });
  const common: Shape[] = ["ROUND", "OVAL", "PEAR", "EMERALD", "CUSHION"];
  for (const ring of rings) {
    await prisma.product.update({
      where: { id: ring.id },
      data: { isSetting: true, settingShapes: [...new Set([ring.shape as Shape, ...common])] },
    });
  }
  console.log(`${rings.length} demo rings are now settings.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
