import { ensureCategories } from "../lib/categories";
import { prisma } from "../lib/prisma";

/**
 * Production bootstrap: make sure the required categories exist with the
 * right size types. Never creates products or sample catalog data.
 */
async function main() {
  await ensureCategories();
  console.log("Ensured Rings, Wedding rings, Necklaces and Earrings categories exist.");
}

main()
  .catch((err) => {
    console.error("Failed to ensure required categories:", err instanceof Error ? err.name : "UnknownError");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
