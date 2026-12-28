import { z } from "zod";
import {
  Metal,
  OrderStatus,
  ProductBadge,
  ProductOptionGroupKind,
  Shape,
  Stone,
  Style,
} from "@prisma/client";
import { dollarsToCents } from "../lib/money";
import { MAX_IMPORT_DUTY_RATE_BPS, TRUST_ICON_KEYS } from "../lib/storeSettings";
import { RING_BOX_ICON_KEYS } from "../lib/ringPageSections";
import {
  CATEGORY_SLUGS,
  validateCategoryProduct,
  type CategoryValidationInput,
} from "../lib/categories";

import { STONE_SHAPES } from "../lib/centreStones";

const emptyToUndefined = (v: unknown) => (v === "" || v === undefined || v === null ? undefined : v);

const intFromQuery = (label: string) =>
  z.preprocess(
    emptyToUndefined,
    z
      .string()
      .regex(/^\d+$/, `${label} must be an integer`)
      .transform((v) => Number(v))
  );

function parseDollars(value: string | number): number | null {
  try {
    return dollarsToCents(value);
  } catch {
    return null;
  }
}

const requiredDollars = (label: string) =>
  z.union([z.string(), z.number()], { error: `${label} is required` }).transform((value, ctx) => {
    const cents = parseDollars(value);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: `${label} must be a dollar amount with up to 2 decimals` });
      return z.NEVER;
    }
    if (cents < 0) {
      ctx.addIssue({ code: "custom", message: `${label} must be zero or more` });
      return z.NEVER;
    }
    return cents;
  });

const optionalDollars = (label: string) =>
  z.preprocess(emptyToUndefined, z.union([z.string(), z.number()]).optional()).transform((value, ctx) => {
    if (value === undefined) return undefined;
    const cents = parseDollars(value);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: `${label} must be a dollar amount with up to 2 decimals` });
      return z.NEVER;
    }
    return cents;
  });

const slugSchema = z
  .string()
  .trim()
  .min(1, "Slug is required")
  .max(200)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase letters, numbers and single hyphens");

const skuSchema = z
  .string()
  .trim()
  .min(1, "SKU is required")
  .max(64)
  .regex(/^[A-Za-z0-9._-]+$/, "SKU may only contain letters, numbers, dots, underscores and hyphens");

/** An optional measurement: blank is saved as "not known" and never shown. */
const optionalMeasure = (label: string, max: number) =>
  z
    .union([z.string(), z.number(), z.null()])
    .transform((v) => (v === null || String(v).trim() === "" ? null : String(v).trim()))
    .refine((v) => v === null || /^\d{1,4}(\.\d{1,2})?$/.test(v), {
      message: `${label} must be a number with up to 2 decimals`,
    })
    .refine((v) => v === null || (Number(v) > 0 && Number(v) <= max), {
      message: `${label} must be more than 0 and at most ${max}`,
    });

const sideStonesSchema = z
  .string()
  .trim()
  .max(160, "Side stones must be 160 characters or fewer")
  .nullable()
  .transform((v) => v || null);

const productImageSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, "Image URL is required")
    .max(500)
    .refine((v) => v.startsWith("/") && !v.startsWith("//") && !v.includes(".."), "Invalid image URL"),
  altText: z.string().trim().min(1, "Image alt text is required").max(200),
  metal: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? null : value),
    z.union([z.enum(Metal), z.null()]).optional()
  ),
});

const productOptionSchema = z.object({
  value: z.string().trim().min(1, "Option value is required").max(60),
  label: z.string().trim().min(1, "Option label is required").max(80),
  priceAdjustmentDollars: optionalDollars("Option price adjustment"),
  enabled: z.boolean().optional().default(true),
});

const productOptionGroupSchema = z
  .object({
    kind: z.enum(ProductOptionGroupKind),
    label: z.string().trim().min(1, "Option group label is required").max(80),
    options: z
      .array(productOptionSchema)
      .min(1, "Each option group needs at least one option")
      .max(20)
      .refine(
        (arr) => {
          const values = arr.map((o) => o.value.trim().toLowerCase());
          return new Set(values).size === values.length;
        },
        { message: "Option values must be unique within a group" }
      ),
  });

const optionGroupsSchema = z
  .array(productOptionGroupSchema)
  .max(3, "At most three option groups are supported")
  .refine((arr) => new Set(arr.map((g) => g.kind)).size === arr.length, {
    message: "Option group kinds must be unique",
  });

const nullableLocalImageUrl = (message: string) =>
  z
    .union([z.string(), z.null()])
    .transform((value) => {
      const trimmed = value === null ? "" : value.trim();
      return trimmed.length > 0 ? trimmed : null;
    })
    .refine((value) => value === null || (value.length <= 500 && value.startsWith("/") && !value.startsWith("//") && !value.includes("..")), {
      message,
    });

const nullableProductImageUrl = nullableLocalImageUrl("On-hand image must be an uploaded file or a local asset");
const nullableProductVideoUrl = nullableLocalImageUrl("Ring video must be an uploaded file").refine(
  (value) => value === null || value.endsWith(".mp4"),
  { message: "Ring video must be an MP4 file" }
);
const nullableRingSectionImageUrl = nullableLocalImageUrl("Ring section image must be an uploaded file or a local asset");

const nullableProductBadge = z.preprocess(
  (value) => (value === "" ? null : value),
  z.union([z.enum(ProductBadge), z.null()])
);

const nullableProductShape = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.union([z.enum(Shape), z.null()])
);

const nullableDollars = (label: string) =>
  z.union([z.string(), z.number(), z.null()]).transform((value, ctx) => {
    if (value === null) return null;
    const trimmed = typeof value === "string" ? value.trim() : value;
    if (trimmed === "") return null;
    const cents = parseDollars(trimmed);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: `${label} must be a dollar amount with up to 2 decimals` });
      return z.NEVER;
    }
    if (cents < 0) {
      ctx.addIssue({ code: "custom", message: `${label} must be zero or more` });
      return z.NEVER;
    }
    return cents;
  });

const variantSchema = z.object({
  id: z.number().int().positive().optional(),
  // Stored in ringSize for legacy reasons; chains store inches and earrings ONE_SIZE.
  ringSize: z.string().trim().min(1, "A size value is required").max(10),
  stock: z.number().int().min(0, "Stock must be zero or more").max(100000),
  sku: skuSchema,
  priceAdjustmentDollars: optionalDollars("Price adjustment"),
});

const variantsSchema = z
  .array(variantSchema)
  .min(1, "At least one size is required")
  .max(20)
  .refine((arr) => new Set(arr.map((v) => v.ringSize)).size === arr.length, {
    message: "Sizes must be unique",
  });

const hsCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{4,10}$/, "HS code must be 4 to 10 digits");

const detailBoxesSchema = z
  .array(
    z.object({
      title: z
        .string()
        .trim()
        .min(1, "Each box needs a title")
        .max(80, "Box titles must be 80 characters or fewer"),
      text: z
        .string()
        .trim()
        .min(1, "Each box needs some text")
        .max(2000, "Box text must be 2000 characters or fewer"),
    })
  )
  .max(10, "Add up to 10 boxes");

function checkCategoryRules(
  data: CategoryValidationInput,
  ctx: z.RefinementCtx
) {
  for (const issue of validateCategoryProduct(data)) {
    ctx.addIssue({ code: "custom", path: issue.path, message: issue.message });
  }
}

const productFields = {
  categorySlug: z.enum(CATEGORY_SLUGS),
  name: z.string().trim().min(1, "Name is required").max(200),
  slug: slugSchema,
  description: z.string().trim().min(1, "Description is required").max(5000),
  basePriceDollars: requiredDollars("Base price"),
  metal: z.enum(Metal),
  purity: z.string().trim().min(1, "Purity is required").max(50),
  stone: z.enum(Stone),
  shape: nullableProductShape.optional(),
  style: z.enum(Style),
  weightGrams: optionalMeasure("Weight", 9999),
  sideStones: sideStonesSchema,
  bandWidthMm: optionalMeasure("Band width", 30),
  settingHeightMm: optionalMeasure("Setting height", 30),
  hsCode: hsCodeSchema,
  onHandImageUrl: nullableProductImageUrl.optional(),
  videoUrl: nullableProductVideoUrl.optional(),
  detailBoxes: detailBoxesSchema,
  isSetting: z.boolean(),
  settingShapes: z
    .array(z.enum(STONE_SHAPES))
    .max(STONE_SHAPES.length)
    .refine((shapes) => new Set(shapes).size === shapes.length, {
      message: "Each shape can only be chosen once",
    }),
  badge: nullableProductBadge.optional(),
  compareAtPriceDollars: nullableDollars("Compare-at price").optional(),
  isFeatured: z.boolean(),
  isActive: z.boolean(),
  madeToOrder: z.boolean(),
  dispatchDays: z
    .number({ error: "Dispatch days must be a number" })
    .int("Dispatch days must be a whole number")
    .min(1, "Dispatch days must be at least 1")
    .max(90, "Dispatch days must be 90 or fewer"),
  pairIds: z
    .array(z.number().int().positive())
    .max(4, "Choose up to 4 pieces")
    .refine((ids) => new Set(ids).size === ids.length, { message: "Each paired piece can only be chosen once" }),
};

export const createProductSchema = z
  .object({
  categorySlug: productFields.categorySlug.optional().default("rings"),
  name: productFields.name,
  slug: productFields.slug,
  description: productFields.description,
  basePriceDollars: productFields.basePriceDollars,
  metal: productFields.metal,
  purity: productFields.purity,
  stone: productFields.stone,
  shape: productFields.shape,
  style: productFields.style,
  weightGrams: productFields.weightGrams.optional(),
  sideStones: productFields.sideStones.optional(),
  bandWidthMm: productFields.bandWidthMm.optional(),
  settingHeightMm: productFields.settingHeightMm.optional(),
  hsCode: productFields.hsCode.optional().default("7113"),
  onHandImageUrl: productFields.onHandImageUrl,
  videoUrl: productFields.videoUrl,
  detailBoxes: productFields.detailBoxes.optional().default([]),
  isSetting: productFields.isSetting.optional().default(false),
  settingShapes: productFields.settingShapes.optional().default([]),
  badge: productFields.badge,
  compareAtPriceDollars: productFields.compareAtPriceDollars,
  isFeatured: productFields.isFeatured.optional().default(false),
  isActive: productFields.isActive.optional().default(true),
  madeToOrder: productFields.madeToOrder.optional().default(false),
  dispatchDays: productFields.dispatchDays.optional().default(3),
  pairIds: productFields.pairIds.optional().default([]),
  images: z.array(productImageSchema).max(10).optional().default([]),
  variants: variantsSchema,
  optionGroups: optionGroupsSchema.optional().default([]),
  })
  .superRefine((data, ctx) => checkCategoryRules(data, ctx));

export const updateProductSchema = z
  .object({
    categorySlug: productFields.categorySlug.optional(),
    name: productFields.name.optional(),
    slug: productFields.slug.optional(),
    description: productFields.description.optional(),
    basePriceDollars: productFields.basePriceDollars.optional(),
    metal: productFields.metal.optional(),
    purity: productFields.purity.optional(),
    stone: productFields.stone.optional(),
    shape: productFields.shape,
    style: productFields.style.optional(),
    weightGrams: productFields.weightGrams.optional(),
    sideStones: productFields.sideStones.optional(),
    bandWidthMm: productFields.bandWidthMm.optional(),
    settingHeightMm: productFields.settingHeightMm.optional(),
    hsCode: productFields.hsCode.optional(),
    onHandImageUrl: productFields.onHandImageUrl,
    videoUrl: productFields.videoUrl,
    detailBoxes: productFields.detailBoxes.optional(),
    isSetting: productFields.isSetting.optional(),
    settingShapes: productFields.settingShapes.optional(),
    badge: productFields.badge,
    compareAtPriceDollars: productFields.compareAtPriceDollars,
    isFeatured: productFields.isFeatured.optional(),
    isActive: productFields.isActive.optional(),
    madeToOrder: productFields.madeToOrder.optional(),
    dispatchDays: productFields.dispatchDays.optional(),
    pairIds: productFields.pairIds.optional(),
    images: z.array(productImageSchema).max(10).optional(),
    variants: variantsSchema.optional(),
    optionGroups: optionGroupsSchema.optional(),
  })
  .refine((data) => Object.values(data).some((v) => v !== undefined), { message: "No changes provided" });

export const adminProductParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const adminProductListQuerySchema = z.object({
  category: z.preprocess(emptyToUndefined, z.enum(CATEGORY_SLUGS).optional()),
  search: z.preprocess(emptyToUndefined, z.string().trim().min(1).max(100).optional()),
  shape: z.preprocess(
    emptyToUndefined,
    z.enum([
      "ROUND", "OVAL", "PEAR", "EMERALD", "RADIANT", "MARQUISE",
      "CUSHION", "ELONGATED_CUSHION", "ELONGATED_HEXAGON", "PRINCESS",
      "ASSCHER", "TOI_ET_MOI",
    ]).optional()
  ),
  style: z.preprocess(emptyToUndefined, z.enum(Style).optional()),
  metal: z.preprocess(emptyToUndefined, z.enum(["YELLOW_GOLD", "WHITE_GOLD", "ROSE_GOLD", "PLATINUM", "SILVER"]).optional()),
  stone: z.preprocess(emptyToUndefined, z.enum(["DIAMOND", "RUBY", "EMERALD", "SAPPHIRE", "NONE"]).optional()),
  status: z.preprocess(emptyToUndefined, z.enum(["active", "inactive", "demo"]).optional()),
  page: z.preprocess((v) => (v === "" || v === undefined ? "1" : v), intFromQuery("page")).refine((v) => v >= 1, {
    message: "page must be >= 1",
  }),
  limit: z.preprocess((v) => (v === "" || v === undefined ? "20" : v), intFromQuery("limit")).refine(
    (v) => v >= 1 && v <= 100,
    { message: "limit must be between 1 and 100" }
  ),
});

export const adminBulkProductsSchema = z.object({
  action: z.enum(["activate", "deactivate"]),
  ids: z.array(z.number().int().positive()).min(1).max(200, { message: "At most 200 products per bulk action" }),
});

export const adminPairingOptionsQuerySchema = z.object({
  excludeId: z.preprocess(emptyToUndefined, z.coerce.number().int().positive().optional()),
});

export const adminOrderListQuerySchema = z.object({
  status: z.preprocess(emptyToUndefined, z.enum(OrderStatus).optional()),
  fulfillmentStatus: z.preprocess(
    emptyToUndefined,
    z
      .enum([
        "PLACED",
        "ACCEPTED",
        "IN_PRODUCTION",
        "QUALITY_CHECK",
        "READY_TO_SHIP",
        "SHIPPED",
        "DELIVERED",
        "ON_HOLD",
        "CANCELLED",
        "RETURN_REQUESTED",
        "RETURNED",
        "REFUNDED",
      ])
      .optional()
  ),
  filter: z.preprocess(emptyToUndefined, z.enum(["LATE", "REFUND_DUE"]).optional()),
  search: z.preprocess(emptyToUndefined, z.string().trim().min(1).max(100).optional()),
  page: z.preprocess((v) => (v === "" || v === undefined ? "1" : v), intFromQuery("page")).refine((v) => v >= 1, {
    message: "page must be >= 1",
  }),
  limit: z.preprocess((v) => (v === "" || v === undefined ? "20" : v), intFromQuery("limit")).refine(
    (v) => v >= 1 && v <= 100,
    { message: "limit must be between 1 and 100" }
  ),
});

export const adminOrderParamsSchema = z.object({
  orderNumber: z.string().trim().regex(/^JER-[A-Z0-9]{10,24}$/, "Invalid order number"),
});

export const adminOrderItemParamsSchema = adminOrderParamsSchema.extend({
  itemId: z.coerce.number().int().positive().max(2147483647),
});

export const confirmRingSizeSchema = z.object({
  variantId: z.number({ error: "Choose a size" }).int().positive(),
  version: z.number({ error: "Order version is required" }).int().positive(),
});

export const adminOrderPhotoParamsSchema = adminOrderParamsSchema.extend({
  photoId: z.coerce.number().int().positive().max(2147483647),
});

export const adminOrderPhotoBodySchema = z.object({
  caption: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().max(140, "Caption must be 140 characters or fewer").optional()
  ),
});

export const adminOrderEmailParamsSchema = adminOrderParamsSchema.extend({
  emailId: z.coerce.number().int().positive(),
});

function parsePercentageToBps(value: string | number): number | null {
  const raw = typeof value === "number" ? String(value) : value.trim();
  if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(raw)) return null;
  const [whole, fraction = ""] = raw.split(".");
  const bps = Number(whole) * 100 + Number((fraction + "00").slice(0, 2));
  if (!Number.isSafeInteger(bps)) return null;
  return bps;
}

const importDutyPercentSchema = z
  .union([z.string(), z.number()], { error: "Import duty percentage is required" })
  .transform((value, ctx) => {
    const bps = parsePercentageToBps(value);
    if (bps === null) {
      ctx.addIssue({
        code: "custom",
        message: "Import duty must be a percentage with up to 2 decimals",
      });
      return z.NEVER;
    }
    if (bps > MAX_IMPORT_DUTY_RATE_BPS) {
      ctx.addIssue({ code: "custom", message: "Import duty cannot exceed 100%" });
      return z.NEVER;
    }
    return bps;
  });

const shippingFeeDollarsSchema = z
  .union([z.string(), z.number()], { error: "Shipping fee is required" })
  .transform((value, ctx) => {
    const cents = parseDollars(value);
    if (cents === null) {
      ctx.addIssue({
        code: "custom",
        message: "Shipping fee must be a dollar amount with up to 2 decimals",
      });
      return z.NEVER;
    }
    if (cents < 0) {
      ctx.addIssue({ code: "custom", message: "Shipping fee must be zero or more" });
      return z.NEVER;
    }
    if (cents > 2_147_483_647) {
      ctx.addIssue({ code: "custom", message: "Shipping fee is too large" });
      return z.NEVER;
    }
    return cents;
  });

const optionalNullableText = (label: string, max: number) =>
  z
    .union([z.string(), z.null()])
    .transform((value) => {
      const trimmed = value === null ? "" : value.trim();
      return trimmed.length > 0 ? trimmed : null;
    })
    .refine((value) => value === null || value.length <= max, {
      message: `${label} must be ${max} characters or fewer`,
    })
    .optional();

const nonNegativeOptionalDollars = (label: string) =>
  z.preprocess(emptyToUndefined, z.union([z.string(), z.number()]).optional()).transform((value, ctx) => {
    if (value === undefined) return undefined;
    const cents = parseDollars(value);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: `${label} must be a dollar amount with up to 2 decimals` });
      return z.NEVER;
    }
    if (cents < 0) {
      ctx.addIssue({ code: "custom", message: `${label} must be zero or more` });
      return z.NEVER;
    }
    if (cents > 2_147_483_647) {
      ctx.addIssue({ code: "custom", message: `${label} is too large` });
      return z.NEVER;
    }
    return cents;
  });

const trustItemSchema = z.object({
  icon: z.enum(TRUST_ICON_KEYS),
  label: z.string().trim().min(1, "Trust item label is required").max(80),
  enabled: z.boolean(),
});

const updateTrustItemsSchema = z
  .array(trustItemSchema)
  .length(4, "The trust row must have exactly 4 items")
  .optional();

const ringBoxItemSchema = z.object({
  icon: z.enum(RING_BOX_ICON_KEYS),
  label: z.string().trim().min(1, "Box item label is required").max(60, "Box item labels must be 60 characters or fewer"),
  enabled: z.boolean(),
});

const ringBoxItemsSchema = z
  .array(ringBoxItemSchema)
  .max(6, "You can show up to 6 box items")
  .refine((items) => new Set(items.map((item) => item.icon)).size === items.length, {
    message: "Each box icon can only be used once",
  });

const ringTimelineStepSchema = z.object({
  timing: z.string().trim().min(1, "Step timing is required").max(40, "Step timing must be 40 characters or fewer"),
  title: z.string().trim().min(1, "Step title is required").max(80, "Step title must be 80 characters or fewer"),
  text: z.string().trim().min(1, "Step text is required").max(200, "Step text must be 200 characters or fewer"),
});

const ringPageSectionsSchema = z.object({
  promise: z.object({
    imageUrl: nullableRingSectionImageUrl,
    caption: z.string().trim().max(200, "Caption must be 200 characters or fewer"),
    label: z.string().trim().min(1, "Label is required").max(60, "Label must be 60 characters or fewer"),
    heading: z.string().trim().min(1, "Heading is required").max(120, "Heading must be 120 characters or fewer"),
    text: z.string().trim().min(1, "Text is required").max(200, "Text must be 200 characters or fewer"),
    boxItems: ringBoxItemsSchema,
  }),
  timeline: z.object({
    steps: z.array(ringTimelineStepSchema).length(4, "The timeline must have four steps"),
    deliveryDaysText: z
      .string()
      .trim()
      .min(1, "Delivery estimate is required")
      .max(60, "Delivery estimate must be 60 characters or fewer"),
    defaultDispatchDays: z
      .number({ error: "Default dispatch days must be a number" })
      .int("Default dispatch days must be a whole number")
      .min(1, "Default dispatch days must be at least 1")
      .max(90, "Default dispatch days must be 90 or fewer"),
  }),
});

export const updateStoreSettingsSchema = z.object({
  shippingFeeDollars: shippingFeeDollarsSchema,
  importDutyPercent: importDutyPercentSchema,
  sellerLegalName: optionalNullableText("Legal name", 200),
  sellerAddress: optionalNullableText("Address", 500),
  sellerGstin: optionalNullableText("GSTIN", 50),
  sellerIec: optionalNullableText("IEC", 50),
  sellerLutReference: optionalNullableText("LUT reference", 100),
  sellerCountryOfOrigin: z.string().trim().min(1, "Country of origin is required").max(100).optional(),
  engravingPriceDollars: nonNegativeOptionalDollars("Engraving price"),
  trustItems: updateTrustItemsSchema,
  returnsLineText: z
    .string()
    .trim()
    .min(1, "Returns line text is required")
    .max(200, "Returns line text must be 200 characters or fewer")
    .optional(),
  ringPageSections: ringPageSectionsSchema.optional(),
});


export const adminLoginSchema = z.object({
  email: z.string().trim().pipe(z.email("Enter a valid email address").max(254)),
  password: z.string().min(1, "Password is required").max(200),
});
