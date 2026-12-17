import { z } from "zod";
import { POLICY_SLUGS } from "../lib/policyDrafts";

export const policySlugParamsSchema = z.object({
  slug: z.enum(POLICY_SLUGS),
});

export const updatePolicySchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(120).optional(),
    description: z
      .union([z.string(), z.null()])
      .transform((value) => {
        if (value === null) return null;
        const trimmed = value.trim();
        return trimmed.length > 0 ? trimmed : null;
      })
      .refine((value) => value === null || value.length <= 300, {
        message: "Description must be 300 characters or fewer",
      })
      .optional(),
    content: z.string().trim().min(1, "Content is required").max(50000).optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "No changes provided",
  });
