import { PrismaClient } from "@prisma/client";
import { RING_PRODUCTS } from "./seed/products";

const prisma = new PrismaClient();

const SIZES = ["5", "6", "7", "8", "9"] as const;

// Deterministic out-of-stock pattern: 6 specific variants across the catalog.
const OUT_OF_STOCK = new Set([
  "aurora-solitaire-diamond-ring-9",
  "luna-halo-diamond-ring-5",
  "celeste-sapphire-halo-ring-8",
  "mira-silver-band-ring-9",
  "ember-ruby-vintage-ring-6",
  "frost-platinum-stackable-ring-5",
]);

function slugToSkuPart(slug: string): string {
  return slug
    .replace(/-ring$/, "")
    .split("-")
    .map((p) => p.slice(0, 3).toUpperCase())
    .join("-");
}

function priceAdjustmentFor(size: string): number {
  // Small deterministic adjustment by size (cents). Keeps pricing integer-based.
  const map: Record<string, number> = { "5": -500, "6": 0, "7": 0, "8": 1000, "9": 1500 };
  return map[size] ?? 0;
}

function stockFor(sku: string, index: number): number {
  if (OUT_OF_STOCK.has(sku)) return 0;
  // Deterministic small stock numbers (1-8).
  return (index % 8) + 1;
}

async function main() {
  const category = await prisma.category.upsert({
    where: { slug: "rings" },
    update: { name: "Rings" },
    create: { name: "Rings", slug: "rings" },
  });

  for (const p of RING_PRODUCTS) {
    const product = await prisma.product.upsert({
      where: { slug: p.slug },
      update: {
        name: p.name,
        description: p.description,
        basePrice: p.basePrice,
        metal: p.metal,
        purity: p.purity,
        stone: p.stone,
        style: p.style,
        weightGrams: p.weightGrams,
        isFeatured: p.isFeatured,
        isActive: true,
        categoryId: category.id,
      },
      create: {
        name: p.name,
        slug: p.slug,
        description: p.description,
        basePrice: p.basePrice,
        metal: p.metal,
        purity: p.purity,
        stone: p.stone,
        style: p.style,
        weightGrams: p.weightGrams,
        isFeatured: p.isFeatured,
        isActive: true,
        categoryId: category.id,
      },
    });

    // 2 images per product (local SVGs). Upsert by (productId, sortOrder).
    const images = [
      {
        sortOrder: 1,
        url: `/images/rings/${p.slug}-1.svg`,
        altText: `${p.name} front view`,
      },
      {
        sortOrder: 2,
        url: `/images/rings/${p.slug}-2.svg`,
        altText: `${p.name} side view`,
      },
    ];

    for (const img of images) {
      await prisma.productImage.upsert({
        where: { productId_sortOrder: { productId: product.id, sortOrder: img.sortOrder } },
        update: { url: img.url, altText: img.altText },
        create: { productId: product.id, ...img },
      });
    }

    // 5 sizes per product. Upsert by SKU (unique).
    for (let i = 0; i < SIZES.length; i++) {
      const size = SIZES[i];
      const sku = `JER-RING-${slugToSkuPart(p.slug)}-${size}`;
      const adjustment = priceAdjustmentFor(size);
      const stock = stockFor(`${p.slug}-${size}`, i + Math.floor(p.basePrice / 100));

      await prisma.productVariant.upsert({
        where: { sku },
        update: {
          ringSize: size,
          stock,
          priceAdjustment: adjustment === 0 ? null : adjustment,
          productId: product.id,
        },
        create: {
          sku,
          ringSize: size,
          stock,
          priceAdjustment: adjustment === 0 ? null : adjustment,
          productId: product.id,
        },
      });
    }
  }

  const counts = {
    categories: await prisma.category.count(),
    products: await prisma.product.count(),
    images: await prisma.productImage.count(),
    variants: await prisma.productVariant.count(),
    outOfStockVariants: await prisma.productVariant.count({ where: { stock: 0 } }),
  };

  console.log("Seed complete. Row counts:", counts);
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

