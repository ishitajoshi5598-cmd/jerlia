/**
 * One-time development data script (NOT a migration).
 *
 * Applies the configurator demo options to every product whose name starts
 * with "DEMO – " in the development database:
 * - Metal colour: Yellow gold / White gold / Rose gold / Platinum (all +$0)
 * - Purity: 10K (-$150), 14K (+$0), 18K (+$350), PT950 (+$350)
 * - Carat: 1ct (+$0), 1.5ct (+$600), 2ct (+$1,200), 3ct (+$2,600)
 * - madeToOrder = true, dispatchDays = 15
 *
 * Safe to re-run: option groups are replaced for matching DEMO products only
 * and no other product, order, or setting is touched.
 *
 * Usage: docker compose exec -T backend npx tsx prisma/apply-demo-options.ts
 */
import { PrismaClient, Prisma } from "@prisma/client";

const prisma = new PrismaClient();

const DEMO_PREFIX = "DEMO \u2013 ";

const DEMO_OPTION_GROUPS: Prisma.ProductOptionGroupCreateWithoutProductInput[] = [
  {
    kind: "METAL_COLOUR",
    label: "Metal colour",
    sortOrder: 1,
    options: {
      create: [
        { value: "YELLOW_GOLD", label: "Yellow gold", priceAdjustment: 0, enabled: true, sortOrder: 1 },
        { value: "WHITE_GOLD", label: "White gold", priceAdjustment: 0, enabled: true, sortOrder: 2 },
        { value: "ROSE_GOLD", label: "Rose gold", priceAdjustment: 0, enabled: true, sortOrder: 3 },
        { value: "PLATINUM", label: "Platinum", priceAdjustment: 0, enabled: true, sortOrder: 4 },
      ],
    },
  },
  {
    kind: "PURITY",
    label: "Purity",
    sortOrder: 2,
    options: {
      create: [
        { value: "10K", label: "10K", priceAdjustment: -15000, enabled: true, sortOrder: 1 },
        { value: "14K", label: "14K", priceAdjustment: 0, enabled: true, sortOrder: 2 },
        { value: "18K", label: "18K", priceAdjustment: 35000, enabled: true, sortOrder: 3 },
        { value: "PT950", label: "PT950", priceAdjustment: 35000, enabled: true, sortOrder: 4 },
      ],
    },
  },
  {
    kind: "CARAT",
    label: "Carat",
    sortOrder: 3,
    options: {
      create: [
        { value: "1ct", label: "1ct", priceAdjustment: 0, enabled: true, sortOrder: 1 },
        { value: "1.5ct", label: "1.5ct", priceAdjustment: 60000, enabled: true, sortOrder: 2 },
        { value: "2ct", label: "2ct", priceAdjustment: 120000, enabled: true, sortOrder: 3 },
        { value: "3ct", label: "3ct", priceAdjustment: 260000, enabled: true, sortOrder: 4 },
      ],
    },
  },
];

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run the DEMO options script in production.");
  }

  const products = await prisma.product.findMany({
    where: { name: { startsWith: DEMO_PREFIX } },
    select: { id: true, slug: true },
    orderBy: { id: "asc" },
  });

  if (products.length === 0) {
    console.log(`No products found with name starting "${DEMO_PREFIX}". Nothing to do.`);
    return;
  }

  await prisma.$transaction(async (tx) => {
    for (const product of products) {
      // Replace any existing groups so the script is idempotent. Orders keep
      // their own option snapshots and never reference group rows.
      await tx.productOptionGroup.deleteMany({ where: { productId: product.id } });
      await tx.product.update({
        where: { id: product.id },
        data: {
          madeToOrder: true,
          dispatchDays: 15,
          optionGroups: { create: DEMO_OPTION_GROUPS },
        },
      });
    }
  });

  console.log(
    `Applied DEMO option groups (metal colour, purity, carat), madeToOrder=true and dispatchDays=15 to ${products.length} products.`
  );
  for (const product of products) {
    console.log(`- ${product.slug}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
