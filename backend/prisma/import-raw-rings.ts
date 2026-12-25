/**
 * Imports the owner's raw demo ring photos into the development database.
 *
 * Usage (inside the backend container):
 *   npx tsx prisma/import-raw-rings.ts --dry-run /tmp/raw-rings
 *   npx tsx prisma/import-raw-rings.ts /tmp/raw-rings
 *   npx tsx prisma/import-raw-rings.ts --undo
 *
 * Safety: refuses to run when NODE_ENV is production, never deletes anything,
 * and leaves the shop unchanged until a single final transaction swaps the
 * active catalogue.
 */
import fs from "fs/promises";
import path from "path";
import { PrismaClient, type Shape } from "@prisma/client";
import { generateImageVariants, VARIANT_WIDTHS } from "../src/lib/imageVariants";
import { getUploadDir } from "../src/lib/uploads";
import {
  parseRawPhoto,
  parseRingFolder,
  parseShapeFolder,
  rawPhotoAltText,
  sortRawPhotos,
  type RawRingFolder,
} from "../src/lib/rawRingParsing";

// PLACEHOLDER PRICES: replace these before launch (integer cents).
const SETTING_BASE_PRICE_CENTS = 89000;
const SIMONA_BASE_PRICE_CENTS = 219000;

const EXPECTED_SHAPE_FOLDERS = 12;
const EXPECTED_RINGS = 358;
const EXPECTED_PHOTOS = 789;
const VARIANT_CONCURRENCY = 4;

const SETTING_TEMPLATE_SLUG = "demo-emmy-asscher-72";
const SIMONA_TEMPLATE_SLUG = "demo-simona-toi-et-moi-372";
const SIMONA_SLUG = "demo-raw-simona-toi-et-moi";

const DEMO_DESCRIPTION =
  "DEMO PRODUCT, for design preview only, not for sale. Photos and details are placeholders and will be replaced before launch.";

// Eight featured settings across different shapes (including Round, Oval, Pear and Emerald)
// so the home page shows a variety of rings.
const FEATURED_SLUGS = new Set([
  "demo-raw-emmy-asscher",
  "demo-raw-claudia-cushion",
  "demo-raw-ava-elongated-cushion",
  "demo-raw-alice-emerald",
  "demo-raw-aisha-marquise",
  "demo-raw-grace-oval",
  "demo-raw-morgan-pear",
  "demo-raw-arya-round",
]);

type Args = {
  dryRun: boolean;
  undo: boolean;
  sourceDir: string | null;
  statePath: string;
};

type ImportState = {
  hiddenProductIds: number[];
  newProductIds: number[];
  savedAt: string;
};

type PhotoPlan = {
  sourcePath: string;
  filename: string;
  url: string;
  altText: string;
  metal: "YELLOW_GOLD" | null;
  sortOrder: number;
};

type RingPlan = {
  ring: RawRingFolder;
  slug: string;
  productName: string;
  basePrice: number;
  isSetting: boolean;
  settingShapes: Shape[];
  isFeatured: boolean;
  photos: PhotoPlan[];
};

function parseArgs(argv: string[]): Args {
  let dryRun = false;
  let undo = false;
  let sourceDir: string | null = null;
  // Keep undo state in the uploads volume (outside git, survives container restarts).
  let statePath =
    process.env.RAW_RING_IMPORT_STATE ||
    path.join(getUploadDir(), ".raw-ring-import-state.json");

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") dryRun = true;
    else if (arg === "--undo") undo = true;
    else if (arg === "--state") {
      statePath = argv[++i];
      if (!statePath) throw new Error("--state requires a path");
    } else if (arg.startsWith("--")) {
      throw new Error(`Unknown option: ${arg}`);
    } else if (!sourceDir) {
      sourceDir = arg;
    } else {
      throw new Error(`Unexpected argument: ${arg}`);
    }
  }

  if (!dryRun && !undo && !sourceDir) {
    throw new Error("Pass the source folder path, e.g. /tmp/raw-rings");
  }
  return { dryRun, undo, sourceDir, statePath };
}

function settingShapesFor(shape: Shape): Shape[] {
  const preferred: Shape[] = [shape, "ROUND", "OVAL", "PEAR", "EMERALD", "CUSHION"];
  return Array.from(new Set(preferred));
}

async function buildPlan(sourceDir: string): Promise<RingPlan[]> {
  const shapeEntries = await fs.readdir(sourceDir, { withFileTypes: true });
  const shapeFolders = shapeEntries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  if (shapeFolders.length !== EXPECTED_SHAPE_FOLDERS) {
    throw new Error(`Expected ${EXPECTED_SHAPE_FOLDERS} shape folders, found ${shapeFolders.length}`);
  }

  const plans: RingPlan[] = [];
  let photoTotal = 0;

  for (const shapeFolder of shapeFolders.sort()) {
    parseShapeFolder(shapeFolder);
    const shapeDir = path.join(sourceDir, shapeFolder);
    const ringFolders = (await fs.readdir(shapeDir, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    for (const ringFolder of ringFolders) {
      const ring = parseRingFolder(shapeFolder, ringFolder);
      const ringDir = path.join(shapeDir, ringFolder);
      const files = (await fs.readdir(ringDir, { withFileTypes: true }))
        .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".jpg"))
        .map((entry) => entry.name)
        .sort();
      const ordered = sortRawPhotos(files.map(parseRawPhoto));

      // One product per folder, keeping high set and low set photos together.
      const isSimona = ring.slug === SIMONA_SLUG;
      const photos: PhotoPlan[] = ordered.map((photo, index) => {
        const n = index + 1;
        const filename = `demo-shop-raw-${ring.shape.slug}-${ring.nameSlug}-${n}.jpg`;
        return {
          sourcePath: path.join(ringDir, photo.filename),
          filename,
          url: `/uploads/${filename}`,
          altText: rawPhotoAltText(ring, photo),
          metal: photo.lifestyle ? null : "YELLOW_GOLD",
          sortOrder: n,
        };
      });

      plans.push({
        ring,
        slug: ring.slug,
        productName: ring.productName,
        basePrice: isSimona ? SIMONA_BASE_PRICE_CENTS : SETTING_BASE_PRICE_CENTS,
        isSetting: !isSimona,
        settingShapes: isSimona ? [] : settingShapesFor(ring.shape.shape as Shape),
        isFeatured: FEATURED_SLUGS.has(ring.slug),
        photos,
      });
      photoTotal += photos.length;
    }
  }

  if (plans.length !== EXPECTED_RINGS || photoTotal !== EXPECTED_PHOTOS) {
    throw new Error(
      `Expected ${EXPECTED_RINGS} rings and ${EXPECTED_PHOTOS} photos, found ${plans.length} rings and ${photoTotal} photos`
    );
  }
  return plans;
}

async function readState(statePath: string): Promise<ImportState | null> {
  try {
    return JSON.parse(await fs.readFile(statePath, "utf8")) as ImportState;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function copyPhotos(plans: RingPlan[], uploadDir: string, dryRun: boolean): Promise<{ copied: number; alreadyThere: number }> {
  const allPhotos = plans.flatMap((plan) => plan.photos);
  let copied = 0;
  let alreadyThere = 0;

  for (let start = 0; start < allPhotos.length; start += VARIANT_CONCURRENCY) {
    const batch = allPhotos.slice(start, start + VARIANT_CONCURRENCY);
    await Promise.all(
      batch.map(async (photo) => {
        const destination = path.join(uploadDir, photo.filename);
        const variants = VARIANT_WIDTHS.flatMap((width) => [
          path.join(uploadDir, `${photo.filename.replace(/\.jpg$/i, "")}-${width}w.webp`),
          path.join(uploadDir, `${photo.filename.replace(/\.jpg$/i, "")}-${width}w.jpg`),
        ]);
        let variantsReady = true;
        for (const variant of variants) {
          try {
            await fs.access(variant);
          } catch {
            variantsReady = false;
            break;
          }
        }

        if (dryRun) {
          try {
            await fs.access(destination);
            alreadyThere += 1;
          } catch {
            copied += 1;
          }
          return;
        }

        let buffer: Buffer;
        try {
          await fs.access(destination);
          alreadyThere += 1;
          buffer = await fs.readFile(destination);
        } catch {
          buffer = await fs.readFile(photo.sourcePath);
          try {
            await fs.writeFile(destination, buffer, { flag: "wx" });
          } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
          }
          copied += 1;
        }
        if (!variantsReady) {
          await generateImageVariants(uploadDir, photo.filename, buffer);
        }
      })
    );
    if ((start / VARIANT_CONCURRENCY + 1) % 25 === 0) {
      console.log(`  photos processed: ${Math.min(start + VARIANT_CONCURRENCY, allPhotos.length)}/${allPhotos.length}`);
    }
  }
  return { copied, alreadyThere };
}

async function undo(prisma: PrismaClient, statePath: string): Promise<void> {
  const state = await readState(statePath);
  if (!state || !Array.isArray(state.hiddenProductIds) || !Array.isArray(state.newProductIds)) {
    throw new Error(`No import state found at ${statePath}; nothing to undo.`);
  }

  const result = await prisma.$transaction(async (tx) => {
    const hide = await tx.product.updateMany({
      where: { id: { in: state.newProductIds } },
      data: { isActive: false },
    });
    const show = await tx.product.updateMany({
      where: { id: { in: state.hiddenProductIds } },
      data: { isActive: true },
    });
    return { hide: hide.count, show: show.count };
  });
  console.log(`Undo complete: hid ${result.hide} imported rings, restored ${result.show} previous rings.`);
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run the raw demo ring importer when NODE_ENV is production.");
  }

  const args = parseArgs(process.argv.slice(2));
  const prisma = new PrismaClient();

  try {
    if (args.undo) {
      await undo(prisma, args.statePath);
      return;
    }

    const sourceDir = args.sourceDir!;
    const uploadDir = getUploadDir();
    const plans = await buildPlan(sourceDir);
    const category = await prisma.category.findUnique({ where: { slug: "rings" } });
    if (!category) throw new Error("Rings category is missing");

    const templateSetting = await prisma.product.findUnique({
      where: { slug: SETTING_TEMPLATE_SLUG },
      include: { optionGroups: { include: { options: true }, orderBy: { sortOrder: "asc" } }, variants: true },
    });
    const templateSimona = await prisma.product.findUnique({
      where: { slug: SIMONA_TEMPLATE_SLUG },
      include: { optionGroups: { include: { options: true }, orderBy: { sortOrder: "asc" } }, variants: true },
    });
    if (!templateSetting || !templateSimona) throw new Error("Template products are missing");

    const existing = await prisma.product.findMany({
      where: { slug: { in: plans.map((plan) => plan.slug) } },
      select: { id: true, slug: true, isActive: true },
    });
    const existingBySlug = new Map(existing.map((product) => [product.slug, product]));
    const missing = plans.filter((plan) => !existingBySlug.has(plan.slug));
    const activeBefore = await prisma.product.findMany({ where: { isActive: true }, select: { id: true, slug: true } });
    const newSlugs = new Set(plans.map((plan) => plan.slug));
    const toHide = activeBefore.filter((product) => !newSlugs.has(product.slug));

    console.log(`Dry run: ${args.dryRun ? "yes" : "no"}`);
    console.log(`Source: ${sourceDir}`);
    console.log(`Shape folders: ${EXPECTED_SHAPE_FOLDERS}, rings: ${plans.length}, photos: ${plans.reduce((sum, p) => sum + p.photos.length, 0)}`);
    console.log(`Uploads directory: ${uploadDir}`);
    console.log(`Already imported rings: ${existing.length}, to create: ${missing.length}`);
    console.log(`Active products to hide: ${toHide.length}`);
    console.log(`Featured rings: ${plans.filter((p) => p.isFeatured).map((p) => p.slug).join(", ")}`);
    const shapeCounts = new Map<string, number>();
    for (const plan of plans) shapeCounts.set(plan.ring.shape.label, (shapeCounts.get(plan.ring.shape.label) ?? 0) + 1);
    console.log("Rings per shape:", [...shapeCounts.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([s, n]) => `${s} ${n}`).join(", "));
    const fewPhotos = plans.filter((plan) => plan.photos.length < 2);
    console.log(`Rings with fewer than 2 photos: ${fewPhotos.length}${fewPhotos.length ? ` (${fewPhotos.map((p) => p.slug).join(", ")})` : ""}`);

    if (args.dryRun) {
      const fileStats = await copyPhotos(plans, uploadDir, true);
      console.log(`Dry run: ${fileStats.copied} files would be copied, ${fileStats.alreadyThere} already exist.`);
      return;
    }

    // 1. Copy files and generate variants before touching the database.
    const fileStats = await copyPhotos(plans, uploadDir, false);
    console.log(`Files: ${fileStats.copied} copied, ${fileStats.alreadyThere} already present.`);

    // 2. Create all missing rings as inactive, in bounded transactions.
    const createdIds: number[] = [];
    for (let start = 0; start < missing.length; start += 25) {
      const batch = missing.slice(start, start + 25);
      const ids = await prisma.$transaction(
        async (tx) => {
          const batchIds: number[] = [];
          for (const plan of batch) {
            const template = plan.isSetting ? templateSetting : templateSimona;
            const slugPart = plan.slug.replace(/^demo-raw-/, "").toUpperCase();
            const created = await tx.product.create({
              data: {
                name: plan.productName,
                slug: plan.slug,
                description: DEMO_DESCRIPTION,
                basePrice: plan.basePrice,
                metal: "YELLOW_GOLD",
                purity: "14K",
                stone: "DIAMOND",
                shape: plan.ring.shape.shape as Shape,
                style: "SOLITAIRE",
                weightGrams: template.weightGrams,
                hsCode: template.hsCode,
                onHandImageUrl: null,
                videoUrl: null,
                detailBoxes: [],
                isSetting: plan.isSetting,
                settingShapes: plan.settingShapes,
                badge: null,
                compareAtPrice: null,
                isFeatured: plan.isFeatured,
                isActive: false,
                madeToOrder: true,
                dispatchDays: 15,
                categoryId: category.id,
                optionGroups: {
                  create: template.optionGroups.map((group) => ({
                    kind: group.kind,
                    label: group.label,
                    sortOrder: group.sortOrder,
                    options: {
                      create: group.options.map((option) => ({
                        value: option.value,
                        label: option.label,
                        priceAdjustment: option.priceAdjustment,
                        enabled: option.enabled,
                        sortOrder: option.sortOrder,
                      })),
                    },
                  })),
                },
                variants: {
                  create: template.variants.map((variant) => ({
                    ringSize: variant.ringSize,
                    stock: variant.stock,
                    sku: `DEMO-RAW-${slugPart}-${variant.ringSize}`,
                    priceAdjustment: variant.priceAdjustment,
                  })),
                },
                images: {
                  create: plan.photos.map((photo) => ({
                    url: photo.url,
                    altText: photo.altText,
                    metal: photo.metal,
                    sortOrder: photo.sortOrder,
                  })),
                },
              },
              select: { id: true },
            });
            batchIds.push(created.id);
          }
          return batchIds;
        },
        { maxWait: 30000, timeout: 180000 }
      );
      createdIds.push(...ids);
      console.log(`  created rings: ${createdIds.length}/${missing.length}`);
    }

    const allNewIds = [...existing.map((p) => p.id), ...createdIds];

    // 3. One final transaction shows the new rings and hides the old ones.
    const inactiveNew = existing.filter((p) => !p.isActive).map((p) => p.id);
    if (createdIds.length > 0 || toHide.length > 0 || inactiveNew.length > 0) {
      await prisma.$transaction(
        async (tx) => {
          await tx.product.updateMany({ where: { id: { in: allNewIds } }, data: { isActive: true } });
          if (toHide.length > 0) {
            await tx.product.updateMany({ where: { id: { in: toHide.map((p) => p.id) } }, data: { isActive: false } });
          }
        },
        { maxWait: 30000, timeout: 120000 }
      );
    }

    // 4. Record the ids this run hid so --undo can restore exactly those products.
    if (toHide.length > 0 || createdIds.length > 0) {
      const previous = await readState(args.statePath);
      const state: ImportState = {
        hiddenProductIds: Array.from(new Set([...(previous?.hiddenProductIds ?? []), ...toHide.map((p) => p.id)])).sort((a, b) => a - b),
        newProductIds: Array.from(new Set(allNewIds)).sort((a, b) => a - b),
        savedAt: new Date().toISOString(),
      };
      await fs.writeFile(args.statePath, JSON.stringify(state, null, 2));
      console.log(`State saved to ${args.statePath}`);
    }

    // 5. Confirm the final state.
    const activeFinal = await prisma.product.findMany({
      where: { isActive: true },
      select: { id: true, slug: true, basePrice: true, images: { select: { url: true } } },
    });
    const imageCount = activeFinal.reduce((sum, p) => sum + p.images.length, 0);
    let missingFiles = 0;
    for (const product of activeFinal) {
      for (const image of product.images) {
        try {
          await fs.access(path.join(uploadDir, path.basename(image.url)));
        } catch {
          missingFiles += 1;
        }
      }
    }
    const badPrices = activeFinal.filter((p) => !Number.isInteger(p.basePrice));
    console.log(
      `Final: ${activeFinal.length} active products, ${imageCount} images, ` +
        `${missingFiles} missing files, ${badPrices.length} non-integer prices.`
    );
    if (activeFinal.length !== EXPECTED_RINGS || imageCount !== EXPECTED_PHOTOS || missingFiles !== 0 || badPrices.length !== 0) {
      throw new Error("Post-import verification failed");
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
