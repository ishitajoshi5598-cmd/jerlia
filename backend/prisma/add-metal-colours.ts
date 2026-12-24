/**
 * Development data script (NOT a migration).
 *
 * Offers every ring in yellow gold, rose gold, white gold and platinum. It only
 * adds what is missing: choices and prices already saved in the admin stay as
 * they are, so it is safe to run again. Silver rings are left alone, because
 * their price is a silver price.
 *
 * Prices it adds are placeholders to correct in the admin:
 * - the four colours cost the same
 * - PT950 costs as much extra as 18K does, or 20% extra on a 14K-only ring
 *
 * Usage: docker compose exec -T backend npx tsx prisma/add-metal-colours.ts
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const COLOURS = [
  { value: "YELLOW_GOLD", label: "Yellow gold" },
  { value: "ROSE_GOLD", label: "Rose gold" },
  { value: "WHITE_GOLD", label: "White gold" },
  { value: "PLATINUM", label: "Platinum" },
];

type NewOption = { value: string; label: string; priceAdjustment: number };

/** Whole steps of $5, in cents. */
const roundCents = (cents: number) => Math.round(cents / 500) * 500;

function missingPurities(
  product: { basePrice: number; metal: string; purity: string },
  saved: { value: string; priceAdjustment: number }[],
): NewOption[] {
  const has = (value: string) => saved.some((option) => option.value === value);
  const platinum = (priceAdjustment: number) => ({
    value: "PT950",
    label: "PT950",
    priceAdjustment,
  });
  if (saved.length > 0) {
    if (has("PT950")) return [];
    const highest = Math.max(0, ...saved.map((option) => option.priceAdjustment));
    return [platinum(saved.find((option) => option.value === "18K")?.priceAdjustment ?? highest)];
  }
  if (product.metal === "PLATINUM") {
    return [{ value: "18K", label: "18K", priceAdjustment: 0 }, platinum(0)];
  }
  const extra = product.purity === "18K" ? 0 : roundCents(product.basePrice * 0.2);
  return [{ value: product.purity, label: product.purity, priceAdjustment: 0 }, platinum(extra)];
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run the metal colours script in production.");
  }

  const products = await prisma.product.findMany({
    where: { metal: { not: "SILVER" } },
    include: { optionGroups: { include: { options: true }, orderBy: { sortOrder: "asc" } } },
    orderBy: { id: "asc" },
  });

  let changed = 0;
  await prisma.$transaction(
    async (tx) => {
      for (const product of products) {
        const groupOf = (kind: string) => product.optionGroups.find((g) => g.kind === kind);
        const colours = COLOURS.filter(
          (colour) => !groupOf("METAL_COLOUR")?.options.some((o) => o.value === colour.value),
        ).map((colour) => ({ ...colour, priceAdjustment: 0 }));
        const purities = missingPurities(product, groupOf("PURITY")?.options ?? []);
        if (colours.length === 0 && purities.length === 0) continue;
        changed += 1;

        // Order numbers are unique per ring, so move the old ones aside first.
        for (const group of product.optionGroups) {
          await tx.productOptionGroup.update({
            where: { id: group.id },
            data: { sortOrder: group.sortOrder + 100 },
          });
        }
        const wanted = [
          { kind: "METAL_COLOUR" as const, label: "Metal colour", sortOrder: 1, add: colours },
          { kind: "PURITY" as const, label: "Purity", sortOrder: 2, add: purities },
          { kind: "CARAT" as const, label: "Carat", sortOrder: 3, add: [] as NewOption[] },
        ];
        for (const { kind, label, sortOrder, add } of wanted) {
          const existing = groupOf(kind);
          if (!existing && add.length === 0) continue;
          const group = existing
            ? await tx.productOptionGroup.update({
                where: { id: existing.id },
                data: { sortOrder },
              })
            : await tx.productOptionGroup.create({
                data: { productId: product.id, kind, label, sortOrder },
              });
          const last = Math.max(0, ...(existing?.options ?? []).map((option) => option.sortOrder));
          await tx.productOption.createMany({
            data: add.map((option, index) => ({
              ...option,
              groupId: group.id,
              sortOrder: last + index + 1,
            })),
          });
        }
      }
    },
    { timeout: 60_000 },
  );

  console.log(`Added missing metal choices to ${changed} of ${products.length} rings.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
