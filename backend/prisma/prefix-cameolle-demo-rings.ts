/**
 * One-time development data script (NOT a migration).
 *
 * Prefixes the names of the rings imported from cameolle.com with "DEMO – "
 * so the demo alert, the Demo tab and future clean-up include them. Matching
 * uses the imported photos (/uploads/demo-shop-*.jpg); names that already have
 * the prefix are skipped, so it is safe to re-run. No other product, order or
 * setting is touched.
 *
 * Usage: docker compose exec -T backend npx tsx prisma/prefix-cameolle-demo-rings.ts
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const DEMO_PREFIX = "DEMO \u2013 ";

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run the DEMO prefix script in production.");
  }

  const products = await prisma.product.findMany({
    where: {
      name: { not: { startsWith: DEMO_PREFIX } },
      images: { some: { url: { startsWith: "/uploads/demo-shop-" } } },
    },
    select: { id: true, name: true },
    orderBy: { id: "asc" },
  });

  if (products.length === 0) {
    console.log("No imported rings need the DEMO prefix. Nothing to do.");
    return;
  }

  await prisma.$transaction(
    products.map((product) =>
      prisma.product.update({
        where: { id: product.id },
        data: { name: `${DEMO_PREFIX}${product.name}` },
      })
    )
  );

  console.log(`Prefixed ${products.length} imported rings with "${DEMO_PREFIX}".`);
  for (const product of products) {
    console.log(`- ${product.name}`);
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
