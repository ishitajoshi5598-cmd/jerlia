import { PrismaClient } from "@prisma/client";
import { execSync } from "child_process";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const DEV_DATABASE_URL =
  process.env.DEV_DATABASE_URL || process.env.DATABASE_URL_DEV || "postgresql://jerlia:jerlia_dev_password@db:5432/jerlia?schema=public";

if (!TEST_DATABASE_URL) {
  throw new Error("TEST_DATABASE_URL is required for tests");
}
if (!TEST_DATABASE_URL.includes("jerlia_test")) {
  throw new Error("Refusing to run tests: TEST_DATABASE_URL must point to the jerlia_test database");
}
if (DEV_DATABASE_URL === TEST_DATABASE_URL) {
  throw new Error("Refusing to run tests: DEV_DATABASE_URL matches TEST_DATABASE_URL");
}

// Point Prisma to the isolated test database ONLY for this test process.
process.env.DATABASE_URL = TEST_DATABASE_URL;

export function getDevDbUrl() {
  return DEV_DATABASE_URL;
}

export const prisma = new PrismaClient();

export async function resetAndSeedTestDb() {
  // Ensure schema is applied to the test database.
  execSync("npx prisma migrate deploy", {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: "pipe",
  });

  // Clean in dependency order (test DB only).
  await prisma.adminSession.deleteMany();
  await prisma.adminUser.deleteMany();
  await prisma.paymentWebhookEvent.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.storeSettings.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();

  // Configured test rates at zero by default so existing totals stay simple;
  // tests that exercise "not configured" flip configured to false explicitly.
  await prisma.storeSettings.create({
    data: { id: 1, shippingFeeCents: 0, importDutyRateBps: 0, configured: true },
  });

  const rings = await prisma.category.create({
    data: { name: "Rings", slug: "rings" },
  });

  const base = {
    categoryId: rings.id,
    isActive: true,
    weightGrams: "3.00",
    purity: "18K",
  } as const;

  await prisma.product.create({
    data: {
      ...base,
      name: "Alpha Diamond Solitaire",
      slug: "alpha-diamond-solitaire",
      description: "A bright diamond solitaire ring.",
      basePrice: 100000,
      metal: "YELLOW_GOLD",
      stone: "DIAMOND",
      style: "SOLITAIRE",
      isFeatured: true,
      createdAt: new Date("2026-01-01T00:00:00Z"),
      images: {
        create: [
          { url: "/images/rings/alpha-diamond-solitaire-1.svg", altText: "Alpha front", sortOrder: 1 },
          { url: "/images/rings/alpha-diamond-solitaire-2.svg", altText: "Alpha side", sortOrder: 2 },
        ],
      },
      variants: {
        create: [
          { ringSize: "5", stock: 2, sku: "TEST-ALPHA-5", priceAdjustment: -500 },
          { ringSize: "6", stock: 3, sku: "TEST-ALPHA-6", priceAdjustment: null },
          { ringSize: "7", stock: 0, sku: "TEST-ALPHA-7", priceAdjustment: null },
          { ringSize: "8", stock: 1, sku: "TEST-ALPHA-8", priceAdjustment: 1000 },
          { ringSize: "9", stock: 1, sku: "TEST-ALPHA-9", priceAdjustment: 1500 },
        ],
      },
    },
  });

  await prisma.product.create({
    data: {
      ...base,
      name: "Beta Emerald Halo",
      slug: "beta-emerald-halo",
      description: "An emerald halo ring with vintage charm.",
      basePrice: 200000,
      metal: "WHITE_GOLD",
      stone: "EMERALD",
      style: "HALO",
      isFeatured: true,
      createdAt: new Date("2026-02-01T00:00:00Z"),
      images: {
        create: [
          { url: "/images/rings/beta-emerald-halo-1.svg", altText: "Beta front", sortOrder: 1 },
          { url: "/images/rings/beta-emerald-halo-2.svg", altText: "Beta side", sortOrder: 2 },
        ],
      },
      variants: {
        create: [
          { ringSize: "5", stock: 1, sku: "TEST-BETA-5", priceAdjustment: -500 },
          { ringSize: "6", stock: 0, sku: "TEST-BETA-6", priceAdjustment: null },
          { ringSize: "7", stock: 2, sku: "TEST-BETA-7", priceAdjustment: null },
          { ringSize: "8", stock: 2, sku: "TEST-BETA-8", priceAdjustment: 1000 },
          { ringSize: "9", stock: 2, sku: "TEST-BETA-9", priceAdjustment: 1500 },
        ],
      },
    },
  });

  await prisma.product.create({
    data: {
      ...base,
      name: "Gamma Ruby Band",
      slug: "gamma-ruby-band",
      description: "A ruby band for everyday wear.",
      basePrice: 50000,
      metal: "ROSE_GOLD",
      stone: "RUBY",
      style: "BAND",
      isFeatured: false,
      createdAt: new Date("2026-03-01T00:00:00Z"),
      images: {
        create: [
          { url: "/images/rings/gamma-ruby-band-1.svg", altText: "Gamma front", sortOrder: 1 },
          { url: "/images/rings/gamma-ruby-band-2.svg", altText: "Gamma side", sortOrder: 2 },
        ],
      },
      variants: {
        create: [
          { ringSize: "5", stock: 5, sku: "TEST-GAMMA-5", priceAdjustment: null },
          { ringSize: "6", stock: 5, sku: "TEST-GAMMA-6", priceAdjustment: null },
          { ringSize: "7", stock: 5, sku: "TEST-GAMMA-7", priceAdjustment: null },
          { ringSize: "8", stock: 5, sku: "TEST-GAMMA-8", priceAdjustment: null },
          { ringSize: "9", stock: 0, sku: "TEST-GAMMA-9", priceAdjustment: null },
        ],
      },
    },
  });

  await prisma.product.create({
    data: {
      ...base,
      name: "Delta Sapphire Vintage",
      slug: "delta-sapphire-vintage",
      description: "A vintage sapphire piece.",
      basePrice: 150000,
      metal: "PLATINUM",
      stone: "SAPPHIRE",
      style: "VINTAGE",
      isFeatured: false,
      isActive: false, // should never be returned by public API
      createdAt: new Date("2026-04-01T00:00:00Z"),
      images: {
        create: [
          { url: "/images/rings/delta-sapphire-vintage-1.svg", altText: "Delta front", sortOrder: 1 },
          { url: "/images/rings/delta-sapphire-vintage-2.svg", altText: "Delta side", sortOrder: 2 },
        ],
      },
      variants: {
        create: [
          { ringSize: "6", stock: 1, sku: "TEST-DELTA-6", priceAdjustment: null },
          { ringSize: "7", stock: 1, sku: "TEST-DELTA-7", priceAdjustment: null },
        ],
      },
    },
  });
}

export async function disconnectTestDb() {
  await prisma.$disconnect();
}
