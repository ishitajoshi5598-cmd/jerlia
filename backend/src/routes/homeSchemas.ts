import { z } from "zod";
import { Style } from "@prisma/client";

// Media fields may only reference local uploaded files or bundled assets.
// External/hotlinked URLs are rejected.
const MEDIA_URL_PATTERN = /^\/(?:uploads|images)\/(?!.*\.\.)[A-Za-z0-9._/-]+$/;
const LINK_URL_PATTERN = /^(?:\/(?!\/)[^\s]*|https:\/\/[^\s]+)$/;

const requiredText = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be ${max} characters or fewer`);

const nullableText = (label: string, max: number) =>
  z
    .union([z.string(), z.null()])
    .transform((value) => {
      const trimmed = value === null ? "" : value.trim();
      return trimmed.length > 0 ? trimmed : null;
    })
    .refine((value) => value === null || value.length <= max, {
      message: `${label} must be ${max} characters or fewer`,
    });

const nullableMediaUrl = (label: string) =>
  z
    .union([z.string(), z.null()])
    .transform((value) => {
      const trimmed = value === null ? "" : value.trim();
      return trimmed.length > 0 ? trimmed : null;
    })
    .refine((value) => value === null || MEDIA_URL_PATTERN.test(value), {
      message: `${label} must be an uploaded file or a local asset`,
    });

const nullableLinkUrl = z
  .union([z.string(), z.null()])
  .transform((value) => {
    const trimmed = value === null ? "" : value.trim();
    return trimmed.length > 0 ? trimmed : null;
  })
  .refine((value) => value === null || (value.length <= 300 && LINK_URL_PATTERN.test(value)), {
    message: "Announcement link must be a site path or an https:// URL",
  });

const heroFocusX = z.enum(["left", "center", "right"]);
const heroFocusY = z.enum(["top", "center", "bottom"]);

export const styleTileSchema = z.object({
  style: z.enum(Style),
  name: requiredText("Style name", 40),
  imageUrl: nullableMediaUrl("Style tile image"),
});

const galleryTileLinkUrl = z
  .union([z.string(), z.null()])
  .transform((value) => {
    const trimmed = value === null ? "" : value.trim();
    return trimmed.length > 0 ? trimmed : null;
  })
  .refine((value) => value === null || (value.length <= 300 && LINK_URL_PATTERN.test(value)), {
    message: "Gallery tile link must be a site path or an https:// URL",
  });

export const galleryTileSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1, "Gallery tile id is required")
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "Invalid gallery tile id"),
  imageUrl: nullableMediaUrl("Gallery tile image"),
  linkUrl: galleryTileLinkUrl,
  label: nullableText("Gallery tile label", 60),
  enabled: z.boolean(),
});

export const updateHomeSettingsSchema = z
  .object({
    announcementEnabled: z.boolean().optional(),
    announcementText: requiredText("Announcement text", 160).optional(),
    announcementLinkLabel: nullableText("Announcement link label", 60).optional(),
    announcementLinkUrl: nullableLinkUrl.optional(),
    heroImageUrl: nullableMediaUrl("Hero image").optional(),
    heroVideoUrl: nullableMediaUrl("Hero video").optional(),
    heroPosterUrl: nullableMediaUrl("Hero poster").optional(),
    heroImageFocusX: heroFocusX.optional(),
    heroImageFocusY: heroFocusY.optional(),
    heroLabel: requiredText("Hero label", 60).optional(),
    heroHeadline: requiredText("Hero headline", 120).optional(),
    heroLine: requiredText("Hero line", 280).optional(),
    heroPrimaryCtaLabel: requiredText("Primary button label", 40).optional(),
    heroSecondaryCtaLabel: requiredText("Secondary button label", 40).optional(),
    statementLead: requiredText("Brand statement lead", 120).optional(),
    statementItalic: requiredText("Brand statement italic phrase", 80).optional(),
    statementBody: requiredText("Brand statement paragraph", 500).optional(),
    styleTiles: z
      .array(styleTileSchema)
      .min(4, "Choose between 4 and 5 style tiles")
      .max(5, "Choose between 4 and 5 style tiles")
      .refine((tiles) => new Set(tiles.map((tile) => tile.style)).size === tiles.length, {
        message: "Each style can only be used once",
      })
      .optional(),
    galleryTiles: z
      .array(galleryTileSchema)
      .max(4, "Up to 4 gallery tiles are allowed")
      .refine((tiles) => new Set(tiles.map((tile) => tile.id)).size === tiles.length, {
        message: "Each gallery tile must have a unique id",
      })
      .refine(
        (tiles) => tiles.every((tile) => !tile.enabled || (tile.imageUrl && tile.linkUrl && tile.label)),
        { message: "Enabled gallery tiles need an image, a link and a label" }
      )
      .optional(),
    craftImageUrl: nullableMediaUrl("Craftsmanship image").optional(),
    craftLabel: requiredText("Craftsmanship label", 60).optional(),
    craftHeadline: requiredText("Craftsmanship headline", 120).optional(),
    craftParagraphOne: requiredText("Craftsmanship paragraph one", 800).optional(),
    craftParagraphTwo: requiredText("Craftsmanship paragraph two", 800).optional(),
    craftCtaLabel: requiredText("Craftsmanship button label", 40).optional(),
    valuesImageUrl: nullableMediaUrl("Values banner image").optional(),
    valuesHeadline: requiredText("Values headline", 120).optional(),
    valuesItemOne: requiredText("Values item one", 80).optional(),
    valuesItemTwo: requiredText("Values item two", 80).optional(),
    valuesItemThree: requiredText("Values item three", 80).optional(),
    aboutTitle: requiredText("About page title", 120).optional(),
    aboutDraft: requiredText("About page text", 4000).optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field is required",
  });

export const reviewIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

const reviewRating = z
  .number({ error: "Rating is required" })
  .int("Rating must be a whole number")
  .min(1, "Rating must be between 1 and 5")
  .max(5, "Rating must be between 1 and 5");

export const createReviewSchema = z.object({
  name: requiredText("Customer name", 80),
  city: nullableText("City", 80).optional(),
  rating: reviewRating,
  text: requiredText("Review text", 1000),
  approved: z.boolean().optional(),
});

export const updateReviewSchema = z
  .object({
    name: requiredText("Customer name", 80).optional(),
    city: nullableText("City", 80).optional(),
    rating: reviewRating.optional(),
    text: requiredText("Review text", 1000).optional(),
    approved: z.boolean().optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one field is required",
  });

export const newsletterSignupSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid email address").max(254, "Email must be 254 characters or fewer")),
  consent: z.literal(true, { error: "Consent is required" }),
});
