import { prisma } from "../lib/prisma";

/**
 * Production bootstrap: make sure the required "Rings" category exists.
 * Never creates products or sample catalog data.
 */
async function main() {
  await prisma.category.upsert({
    where: { slug: "rings" },
    update: {},
    create: { name: "Rings", slug: "rings" },
  });
  console.log('Ensured required "Rings" category exists.');
}

main()
  .catch((err) => {
    console.error("Failed to ensure required category:", err instanceof Error ? err.name : "UnknownError");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
