import { z } from "zod";

const slug = z
  .string()
  .trim()
  .min(1, "Web address is required")
  .max(80, "Web address must be 80 characters or fewer")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Web address must be lowercase letters, numbers and single hyphens",
  );

const fields = {
  slug,
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(120, "Title must be 120 characters or fewer"),
  description: z
    .string()
    .trim()
    .max(300, "Description must be 300 characters or fewer")
    .nullable()
    .transform((value) => value || null),
  content: z
    .string()
    .trim()
    .min(1, "Content is required")
    .max(50000, "Content must be 50000 characters or fewer"),
  isPublished: z.boolean(),
  showInFooter: z.boolean(),
};

export const customPageSlugParamsSchema = z.object({ slug });

export const customPageIdParamsSchema = z.object({
  id: z.coerce.number().int().positive().max(2147483647),
});

export const createCustomPageSchema = z.object({
  ...fields,
  description: fields.description.optional().default(null),
  isPublished: fields.isPublished.optional().default(false),
  showInFooter: fields.showInFooter.optional().default(true),
});

export const updateCustomPageSchema = z
  .object(fields)
  .partial()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "No changes provided",
  });
