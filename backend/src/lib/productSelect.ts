import type { Prisma } from "@prisma/client";

/** Full public product shape shared by the listing, detail and home APIs. */
export const publicProductSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  basePrice: true,
  metal: true,
  purity: true,
  stone: true,
  shape: true,
  style: true,
  weightGrams: true,
  sideStones: true,
  bandWidthMm: true,
  settingHeightMm: true,
  onHandImageUrl: true,
  videoUrl: true,
  detailBoxes: true,
  isSetting: true,
  settingShapes: true,
  badge: true,
  compareAtPrice: true,
  isFeatured: true,
  madeToOrder: true,
  dispatchDays: true,
  createdAt: true,
  category: { select: { name: true, slug: true, sizeType: true } },
  images: {
    select: { url: true, altText: true, metal: true, sortOrder: true },
    orderBy: { sortOrder: "asc" as const },
  },
  variants: {
    select: { id: true, ringSize: true, stock: true, sku: true, priceAdjustment: true },
    orderBy: { ringSize: "asc" as const },
  },
  optionGroups: {
    where: { options: { some: { enabled: true } } },
    select: {
      kind: true,
      label: true,
      sortOrder: true,
      options: {
        // Only enabled options are exposed publicly.
        where: { enabled: true },
        select: { value: true, label: true, priceAdjustment: true, sortOrder: true },
        orderBy: { sortOrder: "asc" as const },
      },
    },
    orderBy: { sortOrder: "asc" as const },
  },
} satisfies Prisma.ProductSelect;
