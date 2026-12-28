import { z } from "zod";
import { Metal, Shape, Stone, Style } from "@prisma/client";
import { CATEGORY_SLUGS } from "../lib/categories";

const emptyToUndefined = (v: unknown) => (v === "" || v === undefined ? undefined : v);

const intFromQuery = (label: string) =>
  z.preprocess(
    emptyToUndefined,
    z
      .string()
      .regex(/^\d+$/, `${label} must be an integer`)
      .transform((v) => Number(v))
  );

const optionalIntFromQuery = (label: string) =>
  z.preprocess(
    emptyToUndefined,
    z
      .string()
      .regex(/^\d+$/, `${label} must be an integer`)
      .transform((v) => Number(v))
      .optional()
  );

export const productListQuerySchema = z
  .object({
    category: z.preprocess(emptyToUndefined, z.enum(CATEGORY_SLUGS).optional()),
    metal: z.preprocess(emptyToUndefined, z.enum(Metal).optional()),
    carat: z.preprocess(emptyToUndefined, z.string().trim().min(1).max(60).optional()),
    madeToOrder: z.preprocess(
      emptyToUndefined,
      z
        .enum(["true", "false"])
        .transform((value) => value === "true")
        .optional()
    ),
    // Only rings that take a centre stone of the customer's choice.
    setting: z.preprocess(emptyToUndefined, z.literal("true").optional()),
    stone: z.preprocess(emptyToUndefined, z.enum(Stone).optional()),
    shape: z.preprocess(emptyToUndefined, z.enum(Shape).optional()),
    style: z.preprocess(emptyToUndefined, z.enum(Style).optional()),
    minPrice: optionalIntFromQuery("minPrice").refine((v) => v === undefined || v >= 0, {
      message: "minPrice must be >= 0",
    }),
    maxPrice: optionalIntFromQuery("maxPrice").refine((v) => v === undefined || v >= 0, {
      message: "maxPrice must be >= 0",
    }),
    size: z.preprocess(emptyToUndefined, z.string().trim().min(1).optional()),
    search: z.preprocess(emptyToUndefined, z.string().trim().min(1).max(100).optional()),
    sort: z.preprocess(
      (v) => (v === "" || v === undefined ? "newest" : v),
      z.enum(["newest", "price_asc", "price_desc"])
    ),
    page: z.preprocess((v) => (v === "" || v === undefined ? "1" : v), intFromQuery("page")).refine(
      (v) => v >= 1,
      { message: "page must be >= 1" }
    ),
    limit: z.preprocess((v) => (v === "" || v === undefined ? "12" : v), intFromQuery("limit")).refine(
      (v) => v >= 1 && v <= 24,
      { message: "limit must be between 1 and 24" }
    ),
  })
  .refine((d) => d.minPrice === undefined || d.maxPrice === undefined || d.minPrice <= d.maxPrice, {
    message: "minPrice must be <= maxPrice",
    path: ["minPrice"],
  });

export type ProductListQuery = z.infer<typeof productListQuerySchema>;

export const productSuggestQuerySchema = z.object({
  q: z.string().trim().min(1, "q is required").max(100),
});

export const productSlugSchema = z.object({
  slug: z.string().trim().min(1).max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid slug"),
});
