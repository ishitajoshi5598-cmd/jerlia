import "dotenv/config";
import { readdir } from "fs/promises";
import { prisma } from "../lib/prisma";
import { getUploadDir } from "../lib/uploads";
import {
  checkLaunchDbState,
  checkLaunchEnv,
  checkUploadFiles,
  formatLaunchCheck,
  hasLaunchCheckFailures,
  type LaunchCheckDbState,
} from "../lib/launchCheck";

/** Host/database shown in the header; credentials are never included. */
function databaseLabel(databaseUrl: string | undefined): string {
  try {
    const parsed = new URL(databaseUrl ?? "");
    return `${parsed.hostname}${parsed.port ? `:${parsed.port}` : ""}${parsed.pathname}`;
  } catch {
    return "unknown";
  }
}

async function uploadFileNames(): Promise<string[]> {
  try {
    const entries = await readdir(getUploadDir(), { withFileTypes: true });
    return entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
  } catch {
    // The uploads directory may not exist yet (fresh deployment).
    return [];
  }
}

async function loadDbState(): Promise<LaunchCheckDbState> {
  const demoProducts = await prisma.product.findMany({
    where: { isActive: true, name: { startsWith: "DEMO", mode: "insensitive" } },
    select: { name: true },
    orderBy: { id: "asc" },
  });

  const imageRows = await prisma.productImage.findMany({
    where: { url: { contains: "demo-shop-" } },
    select: { url: true },
    orderBy: { id: "asc" },
  });

  const svgImages = await prisma.productImage.findMany({
    where: {
      url: { startsWith: "/images/rings/", endsWith: ".svg" },
      product: { isActive: true },
    },
    select: { url: true, product: { select: { name: true } } },
    orderBy: { id: "asc" },
  });

  const svgOnHandProducts = await prisma.product.findMany({
    where: {
      isActive: true,
      onHandImageUrl: { startsWith: "/images/rings/", endsWith: ".svg" },
    },
    select: { name: true, onHandImageUrl: true },
    orderBy: { id: "asc" },
  });

  const seller = await prisma.storeSettings.findUnique({
    where: { id: 1 },
    select: {
      sellerLegalName: true,
      sellerAddress: true,
      sellerGstin: true,
      sellerIec: true,
      sellerLutReference: true,
    },
  });

  const policyPages = await prisma.policyPage.findMany({
    select: { slug: true, content: true },
    orderBy: { slug: "asc" },
  });

  return {
    demoProductNames: demoProducts.map((product) => product.name),
    demoImageUrls: imageRows.map((image) => image.url),
    svgImageProducts: [
      ...svgImages.map((image) => ({ productName: image.product.name, imageUrl: image.url })),
      ...svgOnHandProducts.map((product) => ({
        productName: product.name,
        imageUrl: product.onHandImageUrl ?? "",
      })),
    ],
    sellerDetails: seller,
    policyPages,
  };
}

async function main(): Promise<void> {
  const db = await loadDbState();
  const items = [
    ...checkLaunchEnv(process.env),
    ...checkLaunchDbState(db),
    ...checkUploadFiles(await uploadFileNames()),
  ];

  console.log(`LAUNCH CHECK (database: ${databaseLabel(process.env.DATABASE_URL)})`);
  console.log(formatLaunchCheck(items));

  if (hasLaunchCheckFailures(items)) {
    process.exitCode = 1;
  }
}

main()
  .catch((error: unknown) => {
    // Print only the message: Prisma errors can embed connection details.
    console.error(`Launch check failed to run: ${error instanceof Error ? error.message : "unknown error"}`);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
